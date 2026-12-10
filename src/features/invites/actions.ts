"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { INVITE_COOKIE } from "@/lib/invites/tiers";
import { recordInvite } from "@/features/invites/record";
import { markAnnouncementSeen } from "@/lib/db/announcement-views";
import { INVITE_ANNOUNCEMENT } from "@/lib/announcements";
import { findSignupCode } from "@/lib/promo/signup-code";
import { redeemSignupCode } from "@/features/promo/redeem-signup-code";

export interface NameInviterState {
  error: string | null;
  inviterUsername: string | null;
  /** Set when a promo code (lib/promo/signup-code.ts) was redeemed. */
  promoMessage?: string | null;
}

/** The invite promo showed; never show it to this account again. */
export async function markInvitePromoSeenAction(): Promise<void> {
  try {
    const { supabase, user } = await requireConfirmedUser();
    await markAnnouncementSeen(supabase, user.id, INVITE_ANNOUNCEMENT);
  } catch {
    // Worst case it shows once more on the next launch.
  }
}

/** "Got an invite or promo code?" on the welcome screen and the Invite
 * page: a promo code pays its Coins; anything else is who invited them.
 * With mode=promo (they already have an inviter) only codes are taken. */
export async function nameInviterAction(_prev: NameInviterState, formData: FormData): Promise<NameInviterState> {
  try {
    const { supabase, user } = await requireConfirmedUser();
    const input = String(formData.get("inviter") ?? "");
    const promo = findSignupCode(input);
    if (promo) {
      const redeemed = await redeemSignupCode(supabase, user.id, promo);
      if (!redeemed.ok) return { error: redeemed.error, inviterUsername: null };
      revalidatePath("/welcome");
      revalidatePath("/invite");
      return { error: null, inviterUsername: null, promoMessage: redeemed.message };
    }
    if (formData.get("mode") === "promo") return { error: "That isn't a promo code.", inviterUsername: null };
    const result = await recordInvite(supabase, user.id, input, "username");
    if (!result.ok) return { error: result.error, inviterUsername: null };
    (await cookies()).delete(INVITE_COOKIE);
    revalidatePath("/invite");
    revalidatePath("/welcome");
    return { error: null, inviterUsername: result.inviterUsername };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Couldn't save that. Try again.", inviterUsername: null };
  }
}
