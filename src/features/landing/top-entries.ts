import { createClient } from "@/lib/supabase/server";
import { listTopRatedBuilds } from "@/lib/db/builds";
import { listMainBoardVehicleIds } from "@/lib/db/vehicles";
import { composeLeaderboard, type LeaderboardEntry } from "@/lib/leaderboard/compose-leaderboard";

/** The real top 5 — never placeholder rows (CLAUDE.md: never present
 * mock output as real). Gated by the same ownership-verification check
 * the real /leaderboard page uses (leaderboard-page-content.tsx): a
 * build that isn't eligible there shouldn't get a podium spot here
 * either, or a visitor who clicks through to "See the full leaderboard"
 * would find the #1 build they just saw is nowhere on the real page.
 * Best-effort: an empty result just means the preview doesn't render,
 * never a broken landing page. */
export async function getTopEntries(): Promise<LeaderboardEntry[]> {
  try {
    const supabase = await createClient();
    const verifiedVehicleIds = await listMainBoardVehicleIds(supabase);
    const builds = await listTopRatedBuilds(supabase, 5, verifiedVehicleIds);
    return composeLeaderboard(supabase, builds);
  } catch (err) {
    console.error("Landing page leaderboard fetch failed:", err);
    return [];
  }
}

