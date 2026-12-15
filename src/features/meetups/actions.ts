"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireConfirmedUser as requireUser } from "@/lib/auth/require-confirmed-user";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { isMeetupBillingConfigured } from "@/lib/billing/config";
import { createMeetupCheckoutSession } from "@/lib/billing/stripe";
import {
  createMeetup,
  getMeetupById,
  deleteMeetup,
  listMeetupsByHost,
  updateMeetupStatus,
  MEETUP_TIERS,
  isMeetupTier,
  isPaidMeetupTier,
  type Meetup,
} from "@/lib/db/meetups";
import { getMeetupViewCountsForMeetups } from "@/lib/db/meetup-views";
import { isAttendingMeetup, removeMeetupAttendance, setMeetupAttendance } from "@/lib/db/meetup-attendees";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getVehicleById } from "@/lib/db/vehicles";
import { isMeetupOver } from "@/lib/meetups/attendance";
import { createAuditLog } from "@/lib/db/audit-logs";
import { normalizeSourceUrl, validateMeetup } from "@/lib/validation/meetup";
import { isMeetupRepeat, isValidTimeZone } from "@/lib/meetups/recurrence";
import { rollRepeatingMeetup } from "@/lib/db/meetups";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendPushToUser } from "@/lib/push/send";
import { SITE_URL } from "@/lib/site-url";

/** The host takes their own meet down. RLS (0043) only lets the host
 * delete it; the check here turns anyone else's attempt (which RLS would
 * silently skip) into a real refusal instead of a fake success. */
export async function deleteMeetupAction(meetupId: string): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  try {
    const meetup = await getMeetupById(supabase, meetupId);
    if (!meetup || meetup.host_id !== user.id) return { error: "Only the host can delete this meet." };
    await deleteMeetup(supabase, meetupId);
  } catch {
    return { error: "Couldn't delete it. Try again." };
  }
  revalidatePath("/discover");
  return {};
}

export interface CreateMeetupDraftResult {
  error?: string;
  meetupId?: string;
  /** False for a free listing, which is already in the review queue and
   * must NOT be sent on to checkout. */
  requiresPayment?: boolean;
}

/** Creates the unpaid draft row only — checkout happens in a separate
 * action (createMeetupCheckoutAction) because photos still need to be
 * uploaded and attached to this meetup's id in between the two, the same
 * way compose-post-form.tsx creates a post row before attaching its
 * media. Price/tier are looked up here from MEETUP_TIERS (server-side,
 * keyed by tier name) and never taken from the client directly — so even
 * if a tampered request claimed a cheaper price, this is the value that
 * actually gets inserted and later charged for. */
export async function createMeetupDraftAction({
  title,
  description,
  locationName,
  startsAt,
  lat,
  lng,
  tier,
  crewId,
  repeat = null,
  timezone = null,
  sharedSourceUrl = null,
}: {
  title: string;
  description: string;
  locationName: string;
  startsAt: string;
  lat: number | null;
  lng: number | null;
  tier: string;
  crewId?: string | null;
  /** How often it happens again, or null for a one-off. */
  repeat?: string | null;
  /** The poster's IANA time zone, which a repeating meet's dates follow. */
  timezone?: string | null;
  /** Set when sharing someone else's meet: the link to where it was
   * posted. Shared meets are always free listings. */
  sharedSourceUrl?: string | null;
}): Promise<CreateMeetupDraftResult> {
  if (!isMeetupTier(tier)) {
    return { error: "Choose a valid tier." };
  }
  if (repeat != null && !isMeetupRepeat(repeat)) {
    return { error: "Choose how often it repeats." };
  }
  const zone = timezone && isValidTimeZone(timezone) ? timezone : null;
  if (repeat && !zone) {
    return { error: "Couldn't tell your time zone, so it can't repeat. Post it as a one-off." };
  }
  const shared = sharedSourceUrl != null;
  const sourceUrl = shared ? normalizeSourceUrl(sharedSourceUrl) : null;
  if (shared && !sourceUrl) {
    return { error: "Add the link to where you saw the meet." };
  }
  if (shared && tier !== "free") {
    return { error: "Shared meets are free listings." };
  }
  // Only the paid tiers need Stripe wired up. A free listing never
  // touches it, so an unconfigured billing environment shouldn't stop
  // someone posting a meet.
  const requiresPayment = isPaidMeetupTier(tier);
  if (requiresPayment && !isMeetupBillingConfigured()) {
    return { error: "Paid promotion isn't set up yet." };
  }
  const validationError = validateMeetup({ title, locationName, startsAt });
  if (validationError) return { error: validationError };

  const { supabase, user } = await requireUser();

  try {
    const meetup = await createMeetup(supabase, {
      host_id: user.id,
      title: title.trim(),
      description: description.trim() || null,
      location_name: locationName.trim(),
      starts_at: new Date(startsAt).toISOString(),
      lat,
      lng,
      tier,
      // Server-side from MEETUP_TIERS, never the client — a tampered
      // request claiming 'free' still gets 0 here, and RLS additionally
      // refuses a pending_review insert whose tier isn't 'free'.
      price_cents: MEETUP_TIERS[tier].priceCents,
      // A free meetup skips pending_payment entirely and lands in the
      // same admin review queue a paid one reaches once its webhook
      // fires. It is never self-published; RLS enforces this too.
      status: requiresPayment ? "pending_payment" : "pending_review",
      crew_id: crewId || null,
      // Only sent when used, so a plain one-off meet doesn't depend on
      // 0124's columns existing.
      ...(repeat ? { repeat, timezone: zone } : {}),
      ...(shared ? { shared_by_member: true, source_url: sourceUrl } : {}),
    });
    return { meetupId: meetup.id, requiresPayment };
  } catch {
    return { error: "Couldn't create that meetup. Try again." };
  }
}

export interface CreateMeetupCheckoutResult {
  error?: string;
  url?: string;
}

export async function createMeetupCheckoutAction({
  meetupId,
}: {
  meetupId: string;
}): Promise<CreateMeetupCheckoutResult> {
  if (!isMeetupBillingConfigured()) {
    return { error: "Posting a meetup isn't set up yet." };
  }

  const { supabase, user } = await requireUser();
  if (!user.email) return { error: "Your account needs a confirmed email." };

  // RLS only lets a host read their own meetup regardless of status —
  // this both confirms ownership and that it still exists in one query,
  // with no separate "does this belong to me" check needed.
  const meetup = await getMeetupById(supabase, meetupId);
  if (!meetup || meetup.host_id !== user.id) {
    return { error: "Couldn't find that meetup." };
  }
  if (meetup.status !== "pending_payment") {
    return { error: "That meetup has already been paid for." };
  }

  // Native never reaches this action at all anymore — meetup creation
  // on the app is a NativeCheckoutGate handoff to the web, so this only
  // ever needs plain web URLs.
  const origin = (await headers()).get("origin") ?? SITE_URL;
  const successUrl = `${origin}/discover?success=1`;
  const cancelUrl = `${origin}/discover`;

  let url: string | null;
  try {
    const session = await createMeetupCheckoutSession({
      meetupId: meetup.id,
      title: meetup.title,
      priceCents: meetup.price_cents,
      customerEmail: user.email,
      successUrl,
      cancelUrl,
    });
    url = session.url;
  } catch {
    return { error: "Couldn't start checkout. Try again." };
  }

  if (!url) return { error: "Couldn't start checkout. Try again." };
  return { url };
}

export interface MeetupWithViewCount {
  meetup: Meetup;
  viewCount: number;
}

export interface MyMeetupsResponse {
  meetups: MeetupWithViewCount[];
  requiresAuth: boolean;
}

/** Backs the "My meetups" panel — every meetup someone has hosted,
 * newest first, with its view count. Returns requiresAuth rather than
 * throwing when logged out, same shape as getMyShopPromotionsAction in
 * features/shops/actions.ts, so the panel can show a clean "log in to
 * see this" message instead of a generic error. */
export async function getMyMeetupsAction(): Promise<MyMeetupsResponse> {
  const user = await getCurrentUser();
  if (!user) return { meetups: [], requiresAuth: true };

  const supabase = await createClient();
  const meetups = await listMeetupsByHost(supabase, user.id);
  const viewCounts = await getMeetupViewCountsForMeetups(
    supabase,
    meetups.map((m) => m.id),
  );
  return {
    meetups: meetups.map((meetup) => ({ meetup, viewCount: viewCounts.get(meetup.id) ?? 0 })),
    requiresAuth: false,
  };
}

export async function approveMeetupAction(meetupId: string): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  // Fetched before the update so the push below has the host and title
  // to work with — updateMeetupStatus itself returns nothing.
  const meetup = await getMeetupById(supabase, meetupId);
  // Only a meet waiting for review can go live: never an unpaid, rejected
  // or already-handled one (stale card, double tap).
  if (!meetup || meetup.status !== "pending_review") return;
  await updateMeetupStatus(supabase, meetupId, "active");
  await createAuditLog(supabase, {
    actorId: userId,
    action: "meetup.approved",
    targetType: "meetup",
    targetId: meetupId,
  });
  revalidatePath("/admin/meetups");
  revalidatePath("/discover");
  await sendPushToUser(meetup.host_id, {
    title: "SORZA",
    body: `Your meet "${meetup.title}" was approved — it's live in Discover`,
    url: `/discover/${meetupId}`,
  }, "updates");
}

export async function rejectMeetupAction(meetupId: string): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  const meetup = await getMeetupById(supabase, meetupId);
  if (!meetup || meetup.status !== "pending_review") return;
  await updateMeetupStatus(supabase, meetupId, "rejected");
  await createAuditLog(supabase, {
    actorId: userId,
    action: "meetup.rejected",
    targetType: "meetup",
    targetId: meetupId,
  });
  revalidatePath("/admin/meetups");
  if (meetup) {
    // RLS still lets a host read their own meetup regardless of status
    // (0043), so this link keeps working even though it's no longer
    // publicly listed.
    await sendPushToUser(meetup.host_id, {
      title: "SORZA",
      body: `Your meet "${meetup.title}" wasn't approved`,
      url: `/discover/${meetupId}`,
    }, "updates");
  }
}

export interface AttendanceResult {
  error?: string;
}

/** Says you're going to a meet, bringing `vehicleId` (or no car), or
 * switches the car if you'd already said you're going. The vehicle has to
 * be yours and the meet has to be live and not over; RLS on
 * meetup_attendees (0098) enforces the same rules, this just turns them
 * into readable messages. */
export async function attendMeetupAction(
  meetupId: string,
  vehicleId: string | null,
): Promise<AttendanceResult> {
  const { supabase, user } = await requireUser();
  let meetup = await getMeetupById(supabase, meetupId);
  if (!meetup || meetup.status !== "active") return { error: "This meet isn't open yet." };
  // A repeating meet whose last date just passed: save its next date now
  // rather than waiting on the daily job, so the RSVP is for that date.
  if (meetup.repeat && isMeetupOver(meetup.starts_at)) {
    meetup = (await rollRepeatingMeetup(createServiceRoleClient(), meetup).catch(() => null)) ?? meetup;
  }
  if (isMeetupOver(meetup.starts_at)) return { error: "This meet has already happened." };
  const host = { id: meetup.host_id, title: meetup.title, imported: meetup.external_source != null };

  if (vehicleId) {
    const vehicle = await getVehicleById(supabase, vehicleId);
    if (!vehicle || vehicle.owner_id !== user.id) {
      return { error: "Pick a car from your own garage." };
    }
  }

  let isNew: boolean;
  try {
    isNew = !(await isAttendingMeetup(supabase, meetupId, user.id));
    await setMeetupAttendance(supabase, meetupId, user.id, vehicleId);
  } catch {
    return { error: "Couldn't save that. Try again." };
  }

  // Push the host, the first time only: switching cars isn't news. The
  // Activity entry comes from the trigger in 0099, on the same rule. An
  // imported car show's "host" is just the account it's listed under.
  if (isNew && host.id !== user.id && !host.imported) {
    after(async () => {
      const attendee = await getProfileByUserId(supabase, user.id);
      await sendPushToUser(
        host.id,
        {
          title: "SORZA",
          body: `@${attendee?.username ?? "Someone"} is going to ${host.title}`,
          url: `/discover/${meetupId}`,
        },
        "meets",
      );
    });
  }

  revalidatePath(`/discover/${meetupId}`);
  revalidatePath("/discover");
  return {};
}

export async function leaveMeetupAction(meetupId: string): Promise<AttendanceResult> {
  const { supabase, user } = await requireUser();
  try {
    await removeMeetupAttendance(supabase, meetupId, user.id);
  } catch {
    return { error: "Couldn't save that. Try again." };
  }
  revalidatePath(`/discover/${meetupId}`);
  revalidatePath("/discover");
  return {};
}
