import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { listBuildScores } from "@/lib/db/build-scores";

/** How a car's SORZA score moved because of something that just
 * happened at `at` (a new star rating, a battle win): its score now
 * against its score a moment before. Null when it didn't go up (or the
 * car isn't rated), so callers only ever announce a real gain. */
export async function scoreGainSince(
  supabase: SupabaseClient<Database>,
  vehicleId: string,
  at: Date,
): Promise<{ score: number; gain: number } | null> {
  const before = new Date(at.getTime() - 1000);
  const [[now], [then]] = await Promise.all([
    listBuildScores(supabase, { vehicleIds: [vehicleId] }),
    listBuildScores(supabase, { vehicleIds: [vehicleId], at: before }),
  ]);
  if (!now || !then) return null;
  const gain = Math.round((now.score - then.score) * 100) / 100;
  return gain > 0 ? { score: now.score, gain } : null;
}

/** "Your score went up to 93.42 (+0.81)". */
export function scoreGainLine(gain: { score: number; gain: number }): string {
  return `Your score went up to ${gain.score.toFixed(2)} (+${gain.gain.toFixed(2)})`;
}
