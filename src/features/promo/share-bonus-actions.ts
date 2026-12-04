"use server";

import { revalidatePath } from "next/cache";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { markAnnouncementSeen } from "@/lib/db/announcement-views";
import { insertShareProof } from "@/lib/db/share-proofs";
import { isShareBonusLive, normalizeShareLink, SHARE_BONUS, SHARE_BONUS_PATH } from "@/lib/promo/share-bonus";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The share-bonus pop-up showed: never show it to this account again. */
export async function markShareBonusSeenAction(): Promise<void> {
  try {
    const { supabase, user } = await requireConfirmedUser();
    await markAnnouncementSeen(supabase, user.id, SHARE_BONUS.id);
  } catch {
    // Worst case it shows once more on the next launch.
  }
}

/** Sends a screenshot (already uploaded as the caller's own media) and an
 * optional link for an admin to check. Nothing is paid here. */
export async function submitShareProofAction(mediaId: string, rawLink: string): Promise<{ error: string | null }> {
  if (!isShareBonusLive(new Date())) return { error: "This offer has ended." };
  if (!UUID.test(mediaId)) return { error: "Add a screenshot first." };
  const link = normalizeShareLink(rawLink);
  if ("error" in link) return { error: link.error };
  try {
    const { supabase, user } = await requireConfirmedUser();
    await insertShareProof(supabase, { userId: user.id, mediaId, link: link.link });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") return { error: "You already sent one. We're checking it." };
    // 42P01 / PGRST205: 0146 hasn't run yet.
    return { error: "Couldn't send that. Try again." };
  }
  revalidatePath(SHARE_BONUS_PATH);
  return { error: null };
}
