import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { listReferralsByReferrer } from "@/lib/db/referrals";
import {
  computeCreatorEarnings,
  type CreatorEarnings,
  type ReferredPurchase,
} from "@/lib/creators/earnings";

export type CreatorPartner = Database["public"]["Tables"]["creator_partners"]["Row"];
export type CreatorLedgerEntry = Database["public"]["Tables"]["creator_ledger"]["Row"];

function untyped(supabase: SupabaseClient<Database>): SupabaseClient {
  return supabase as unknown as SupabaseClient;
}

/** This person's creator deal, if they have one (theirs or an admin's
 * read, by RLS). */
export async function getCreatorPartner(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<CreatorPartner | null> {
  const { data, error } = await supabase.from("creator_partners").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

/** Every creator deal, newest first (admins only, by RLS). */
export async function listCreatorPartners(supabase: SupabaseClient<Database>): Promise<CreatorPartner[]> {
  const { data, error } = await supabase
    .from("creator_partners")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertCreatorPartner(
  supabase: SupabaseClient<Database>,
  row: Database["public"]["Tables"]["creator_partners"]["Insert"],
): Promise<void> {
  const { error } = await supabase.from("creator_partners").insert(row);
  if (error) throw error;
}

/** Credits and payouts, newest first. */
export async function listCreatorLedger(
  supabase: SupabaseClient<Database>,
  partnerIds: string[],
): Promise<CreatorLedgerEntry[]> {
  if (partnerIds.length === 0) return [];
  const { data, error } = await supabase
    .from("creator_ledger")
    .select("*")
    .in("partner_id", partnerIds)
    .order("happened_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function insertCreatorLedgerEntry(
  supabase: SupabaseClient<Database>,
  row: Database["public"]["Tables"]["creator_ledger"]["Insert"],
): Promise<void> {
  const { error } = await supabase.from("creator_ledger").insert(row);
  if (error) throw error;
}

/** Whose creator invite code this is (0150), or null. */
export async function creatorForRefCode(supabase: SupabaseClient<Database>, code: string): Promise<string | null> {
  const { data, error } = await untyped(supabase).rpc("creator_for_ref_code", { code });
  if (error) throw error;
  return typeof data === "string" ? data : null;
}

// Printed orders that were paid for. Failed prints are left out: those
// get refunded by hand.
const PAID_ORDER = ["paid", "sent_to_printer"] as const;

/**
 * Everything these people bought with real money since `since`: Coins,
 * tees, posters, decals, ads, meets and shop promotions. Read straight
 * from the tables that record each sale, so it can't drift from what was
 * actually sold. Needs a client that can read other people's purchases:
 * an admin's (0119) or the service role.
 */
export async function listPurchasesBy(
  supabase: SupabaseClient<Database>,
  buyerIds: string[],
  since: string,
): Promise<ReferredPurchase[]> {
  const purchases: ReferredPurchase[] = [];
  const none = () => [];
  // Chunked so a big creator's list stays inside the URL length limit.
  for (let i = 0; i < buyerIds.length; i += 200) {
    const ids = buyerIds.slice(i, i + 200);
    const [points, tees, posters, decals, ads, meets, promos] = await Promise.all([
      supabase
        .from("points_purchases")
        .select("user_id, provider, amount_cents, refunded_at, created_at")
        .in("user_id", ids)
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("tee_orders")
        .select("user_id, amount_cents, created_at")
        .in("user_id", ids)
        .in("status", PAID_ORDER)
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("poster_orders")
        .select("user_id, amount_cents, created_at")
        .in("user_id", ids)
        .in("status", PAID_ORDER)
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("decal_orders")
        .select("user_id, amount_cents, created_at")
        .in("user_id", ids)
        .in("status", PAID_ORDER)
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("ad_campaigns")
        .select("advertiser_id, price_cents, status, created_at")
        .in("advertiser_id", ids)
        .neq("status", "pending_payment")
        .neq("status", "rejected")
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("meetups")
        .select("host_id, price_cents, status, created_at")
        .in("host_id", ids)
        .neq("status", "pending_payment")
        .neq("status", "rejected")
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
      supabase
        .from("shop_promotions")
        .select("promoter_id, price_cents, created_at")
        .in("promoter_id", ids)
        .eq("status", "active")
        .is("comped_by", null)
        .gte("created_at", since)
        .then((r) => r.data ?? [], none),
    ]);
    for (const p of points) {
      purchases.push({
        buyerId: p.user_id,
        amountCents: p.amount_cents,
        createdAt: p.created_at,
        refunded: Boolean(p.refunded_at),
        store: p.provider,
      });
    }
    for (const o of [...tees, ...posters, ...decals]) {
      purchases.push({ buyerId: o.user_id, amountCents: o.amount_cents, createdAt: o.created_at });
    }
    for (const a of ads) purchases.push({ buyerId: a.advertiser_id, amountCents: a.price_cents, createdAt: a.created_at });
    for (const m of meets) purchases.push({ buyerId: m.host_id, amountCents: m.price_cents, createdAt: m.created_at });
    for (const p of promos) purchases.push({ buyerId: p.promoter_id, amountCents: p.price_cents, createdAt: p.created_at });
  }
  return purchases;
}

export interface CreatorEarningsReport {
  partner: CreatorPartner;
  earnings: CreatorEarnings;
  ledger: CreatorLedgerEntry[];
  referrals: { inviteeId: string; joinedAt: string }[];
}

/**
 * A creator's earnings, worked out now from their invites and what those
 * people bought (lib/creators/earnings.ts). `purchasesClient` must be
 * able to read other people's purchases (an admin's or the service
 * role); `supabase` reads the deal, invites and ledger.
 */
export async function loadCreatorEarnings(
  supabase: SupabaseClient<Database>,
  purchasesClient: SupabaseClient<Database>,
  partner: CreatorPartner,
): Promise<CreatorEarningsReport> {
  const [invites, ledger] = await Promise.all([
    listReferralsByReferrer(purchasesClient, partner.user_id),
    listCreatorLedger(supabase, [partner.user_id]),
  ]);
  const referrals = invites.map((r) => ({ inviteeId: r.invitee_id, joinedAt: r.created_at }));
  const purchases = await listPurchasesBy(
    purchasesClient,
    referrals.map((r) => r.inviteeId),
    partner.started_at,
  );
  const earnings = computeCreatorEarnings({
    deal: {
      referralShareBps: partner.referral_share_bps,
      referralMonths: partner.referral_months,
      startedAt: partner.started_at,
    },
    referrals,
    purchases,
    ledger: ledger.map((l) => ({ kind: l.kind, amountCents: l.amount_cents })),
  });
  return { partner, earnings, ledger, referrals };
}
