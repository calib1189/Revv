import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getProfileByUserId } from "@/lib/db/profiles";
import { insertAdminGrant } from "@/lib/db/points";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { canNameInviter } from "@/lib/invites/tiers";
import type { SignupCode } from "@/lib/promo/signup-code";

export type RedeemResult = { ok: true; message: string } | { ok: false; error: string };

/** Pays a signup promo code's Coins to this account: only in its first
 * week, and once per code per person (the ledger's unique key). Server
 * only: the grant is written with the service role. */
export async function redeemSignupCode(
  supabase: SupabaseClient<Database>,
  userId: string,
  code: SignupCode,
): Promise<RedeemResult> {
  const profile = await getProfileByUserId(supabase, userId);
  if (!profile || !canNameInviter(profile.created_at, Date.now())) {
    return { ok: false, error: `${code.code} is for new accounts, in their first week.` };
  }
  const paid = await insertAdminGrant(createServiceRoleClient(), userId, code.id, code.points);
  if (!paid) return { ok: false, error: `You've already used ${code.code}.` };
  return { ok: true, message: `${code.code} worked: ${code.points.toLocaleString("en-US")} free Coins are yours.` };
}
