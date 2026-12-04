import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getLatestShareProof } from "@/lib/db/share-proofs";
import { hasAdminGrant } from "@/lib/db/points";
import { isShareBonusLive, SHARE_BONUS, shareBonusReminder, type ShareBonusReminder } from "@/lib/promo/share-bonus";

/** This person's Share SORZA reminder, or null. Any read failing (0146
 * not run yet) means null, so a reminder never leads to a broken page. */
export async function loadShareBonusReminder(
  supabase: SupabaseClient<Database>,
  userId: string,
  now: Date = new Date(),
): Promise<ShareBonusReminder> {
  try {
    const [paid, proof] = await Promise.all([
      hasAdminGrant(supabase, userId, SHARE_BONUS.id),
      getLatestShareProof(supabase, userId),
    ]);
    return shareBonusReminder({ live: isShareBonusLive(now), paid, latestStatus: proof?.status ?? null });
  } catch {
    return null;
  }
}
