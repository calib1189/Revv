"use server";

import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { markAnnouncementSeen } from "@/lib/db/announcement-views";
import { INVITE_CHALLENGE } from "@/lib/promo/invite-challenge";

/** The invite-challenge pop-up showed: never show it to this account again. */
export async function markInviteChallengeSeenAction(): Promise<void> {
  try {
    const { supabase, user } = await requireConfirmedUser();
    await markAnnouncementSeen(supabase, user.id, INVITE_CHALLENGE.id);
  } catch {
    // Worst case it shows once more on the next launch.
  }
}
