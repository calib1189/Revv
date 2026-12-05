import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isMeetupOver, MEETUP_GRACE_MS } from "@/lib/meetups/attendance";
import { nextOccurrence } from "@/lib/meetups/recurrence";
import type { ImportedMeet } from "@/lib/meetups/ticketmaster";

export type Meetup = Database["public"]["Tables"]["meetups"]["Row"];
export type MeetupInsert = Database["public"]["Tables"]["meetups"]["Insert"];
export type MeetupTier = Meetup["tier"];

/** The only prices that exist — looked up server-side by tier key, never
 * trusted from the client, same reasoning as AD_TIERS in ad-campaigns.ts.
 * Labels match the Silver/Gold/Diamond branding used across every paid
 * tier in the app — see components/ui/tier-picker.tsx. Each tier sorts
 * ahead of every tier below it regardless of distance (enforced
 * client-side in meetups-list.tsx, using MEETUP_TIER_RANK below) — the
 * same "pay for more visibility" idea as an ad campaign, just for a
 * listing. Diamond is top-tier placement, NOT a guaranteed #1 slot: two
 * Diamond meets in the same area are tie-broken by distance from
 * whoever's viewing, same as shop promotions (see
 * shop-promotions.ts) — don't market it as exclusive in copy. */
export const MEETUP_TIERS: Record<MeetupTier, { label: string; priceCents: number }> = {
  free: { label: "Free", priceCents: 0 },
  standard: { label: "Silver", priceCents: 1000 },
  promoted: { label: "Gold", priceCents: 2500 },
  diamond: { label: "Diamond", priceCents: 5000 },
};

/** A free listing is the one tier that never touches Stripe, which is
 * what lets it be created entirely inside the iOS app — see
 * 0090_meetup_free_tier.sql. */
export function isPaidMeetupTier(tier: MeetupTier): boolean {
  return MEETUP_TIERS[tier].priceCents > 0;
}

/** Higher first — the single source of truth for ranking tiers against
 * each other when sorting meetups, mirroring SHOP_PROMOTION_TIER_RANK. */
export const MEETUP_TIER_RANK: Record<MeetupTier, number> = {
  diamond: 4,
  promoted: 3,
  standard: 2,
  free: 1,
};

export function isMeetupTier(value: string): value is MeetupTier {
  return value in MEETUP_TIERS;
}

/** Upcoming meetups, soonest first. A small grace window keeps a meetup
 * visible for a bit after it starts rather than yanking it the instant the
 * clock ticks past starts_at. `status = 'active'` is also enforced by RLS
 * for anyone but the host, but filtering here too keeps this query
 * correct on its own terms rather than leaning entirely on that.
 *
 * Promoted-first ordering happens client-side in meetups-list.tsx,
 * alongside the distance sort it already does — not here, since
 * PostgREST's .order() can't express "promoted' before 'standard'"
 * without leaning on tier names happening to sort alphabetically the
 * right way, which is fragile and stops being true the moment a third
 * tier is added. */
export async function listUpcomingMeetups(
  supabase: SupabaseClient<Database>,
): Promise<Meetup[]> {
  const now = Date.now();
  const graceWindow = new Date(now - MEETUP_GRACE_MS).toISOString();
  const base = () => supabase.from("meetups").select("*").eq("status", "active");
  let { data, error } = await base()
    // A repeating meet whose date just passed is still upcoming: it's on
    // to its next date even before the daily job has saved that.
    .or(`starts_at.gte.${graceWindow},repeat.not.is.null`)
    .order("starts_at", { ascending: true });
  // Before 0124 adds `repeat`, no meet repeats: the plain upcoming list.
  if (error?.code === "42703") {
    ({ data, error } = await base().gte("starts_at", graceWindow).order("starts_at", { ascending: true }));
  }

  if (error) throw error;
  return (data ?? [])
    .map((m) => withCurrentDate(m, now))
    .filter((m) => !isMeetupOver(m.starts_at, now))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/** A repeating meet as of now: its date moved on past any that are over.
 * The daily job saves the same date (rollRepeatingMeetup); this covers
 * the hours before it runs. A one-off meet is returned unchanged. */
export function withCurrentDate(meetup: Meetup, now: number = Date.now()): Meetup {
  if (!meetup.repeat) return meetup;
  const startsAt = nextOccurrence(meetup.starts_at, meetup.repeat, meetup.timezone, now);
  return startsAt === meetup.starts_at ? meetup : { ...meetup, starts_at: startsAt };
}

/** Live repeating meets whose saved date is over, for the daily job. */
export async function listDueRepeatingMeetups(
  supabase: SupabaseClient<Database>,
  now: number = Date.now(),
): Promise<Meetup[]> {
  const { data, error } = await supabase
    .from("meetups")
    .select("*")
    .eq("status", "active")
    .not("repeat", "is", null)
    .lt("starts_at", new Date(now - MEETUP_GRACE_MS).toISOString());
  if (error) throw error;
  return data;
}

/**
 * Saves a repeating meet's next date and clears its "going" list, which
 * was for the date that's over. Service role only: hosts have no update
 * policy on meetups (0043). Guarded on the old date, so two runs at once
 * move it on once. Returns the meet as saved, or null if nothing changed.
 */
export async function rollRepeatingMeetup(
  service: SupabaseClient<Database>,
  meetup: Meetup,
  now: number = Date.now(),
): Promise<Meetup | null> {
  const next = withCurrentDate(meetup, now);
  if (next.starts_at === meetup.starts_at) return null;
  const { data, error } = await service
    .from("meetups")
    .update({ starts_at: next.starts_at })
    .eq("id", meetup.id)
    .eq("starts_at", meetup.starts_at)
    .select("*");
  if (error) throw error;
  if (!data.length) return null;
  const cleared = await service.from("meetup_attendees").delete().eq("meetup_id", meetup.id);
  if (cleared.error) throw cleared.error;
  return data[0];
}

/**
 * Lists Ticketmaster car shows, or updates ones already listed. An update
 * changes only the event's own details (name, time, place, link), never
 * its status: one an admin took down stays down.
 */
export async function saveImportedMeetups(
  service: SupabaseClient<Database>,
  hostId: string,
  meets: ImportedMeet[],
): Promise<{ added: number; updated: number }> {
  if (meets.length === 0) return { added: 0, updated: 0 };
  const details = (m: ImportedMeet) => ({
    title: m.title,
    starts_at: m.startsAt,
    timezone: m.timezone,
    location_name: m.locationName,
    lat: m.lat,
    lng: m.lng,
    source_url: m.url,
  });
  type Details = Omit<ReturnType<typeof details>, "source_url"> & { source_url: string | null };

  // What's already listed, to add only new events and update only ones
  // whose details changed.
  const existing = new Map<string, Details>();
  for (let i = 0; i < meets.length; i += 150) {
    const { data, error } = await service
      .from("meetups")
      .select("external_id, title, starts_at, timezone, location_name, lat, lng, source_url")
      .eq("external_source", "ticketmaster")
      .in("external_id", meets.slice(i, i + 150).map((m) => m.externalId));
    if (error) throw error;
    for (const { external_id, ...row } of data) {
      if (external_id) existing.set(external_id, { ...row, starts_at: new Date(row.starts_at).toISOString() });
    }
  }

  const fresh = meets.filter((m) => !existing.has(m.externalId));
  if (fresh.length > 0) {
    const { error } = await service.from("meetups").insert(
      fresh.map((m) => ({
        ...details(m),
        host_id: hostId,
        status: "active" as const,
        tier: "free" as const,
        price_cents: 0,
        external_source: "ticketmaster" as const,
        external_id: m.externalId,
      })),
    );
    if (error) throw error;
  }

  let updated = 0;
  for (const m of meets) {
    const saved = existing.get(m.externalId);
    if (!saved || JSON.stringify(saved) === JSON.stringify(details(m))) continue;
    const { error } = await service
      .from("meetups")
      .update(details(m))
      .eq("external_source", "ticketmaster")
      .eq("external_id", m.externalId);
    if (error) throw error;
    updated += 1;
  }
  return { added: fresh.length, updated };
}

/** A single crew's Events tab — every meetup tagged to that crew,
 * regardless of status, since a leader/admin browsing their own crew's
 * page should still see one they just created that's still
 * pending_payment/pending_review (RLS's own host/admin read policies
 * already gate who can actually see a non-active row here). */
export async function listCrewMeetups(
  supabase: SupabaseClient<Database>,
  crewId: string,
): Promise<Meetup[]> {
  const { data, error } = await supabase
    .from("meetups")
    .select("*")
    .eq("crew_id", crewId)
    .order("starts_at", { ascending: true });

  if (error) throw error;
  return data.map((m) => withCurrentDate(m));
}

export async function getMeetupById(
  supabase: SupabaseClient<Database>,
  meetupId: string,
): Promise<Meetup | null> {
  const { data, error } = await supabase
    .from("meetups")
    .select("*")
    .eq("id", meetupId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function listMeetupsByHost(
  supabase: SupabaseClient<Database>,
  hostId: string,
): Promise<Meetup[]> {
  const { data, error } = await supabase
    .from("meetups")
    .select("*")
    .eq("host_id", hostId)
    .order("starts_at", { ascending: true });

  if (error) throw error;
  return data.map((m) => withCurrentDate(m));
}

export async function createMeetup(
  supabase: SupabaseClient<Database>,
  meetup: MeetupInsert,
): Promise<Meetup> {
  const { data, error } = await supabase
    .from("meetups")
    .insert(meetup)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteMeetup(
  supabase: SupabaseClient<Database>,
  meetupId: string,
): Promise<void> {
  const { error } = await supabase.from("meetups").delete().eq("id", meetupId);
  if (error) throw error;
}

/** The admin review queue's source list — mirrors
 * listPendingReviewCampaigns in ad-campaigns.ts exactly. */
export async function listPendingReviewMeetups(
  supabase: SupabaseClient<Database>,
): Promise<Meetup[]> {
  const { data, error } = await supabase
    .from("meetups")
    .select("*")
    .eq("status", "pending_review")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

export async function updateMeetupStatus(
  supabase: SupabaseClient<Database>,
  meetupId: string,
  status: "active" | "rejected",
): Promise<void> {
  const { error } = await supabase.from("meetups").update({ status }).eq("id", meetupId);
  if (error) throw error;
}

/** Live meets for sitemap.xml, newest first. */
export async function listSitemapMeetups(
  supabase: SupabaseClient<Database>,
  limit = 2000,
): Promise<{ id: string; createdAt: string }[]> {
  const { data, error } = await supabase
    .from("meetups")
    .select("id, created_at")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data.map((m) => ({ id: m.id, createdAt: m.created_at }));
}
