"use server";

import { revalidatePath } from "next/cache";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { updateShowcasedAchievements } from "@/lib/db/profiles";
import {
  listUnlockedAchievements,
  getUserAchievement,
  markAchievementClaimed,
} from "@/lib/db/user-achievements";
import { getAchievement } from "@/lib/achievements/catalog";
import { pointsForAchievement } from "@/lib/points/values";

const MAX_SHOWCASED = 3;

export interface ShowcaseState {
  error: string | null;
}

/** Pins up to 3 of the caller's own unlocked achievements to their
 * profile header. Every id gets checked against both the real catalog
 * (a stale/removed id) and the caller's own unlock log (never someone
 * else's, never one they haven't actually earned) — the DB's own check
 * constraint on array length is a backstop, not the only guard. */
export async function updateShowcaseAction(achievementIds: string[]): Promise<ShowcaseState> {
  if (achievementIds.length > MAX_SHOWCASED) {
    return { error: `You can showcase up to ${MAX_SHOWCASED} achievements.` };
  }
  if (new Set(achievementIds).size !== achievementIds.length) {
    return { error: "Duplicate achievement." };
  }
  if (!achievementIds.every((id) => getAchievement(id) != null)) {
    return { error: "Invalid achievement." };
  }

  const { supabase, user } = await requireConfirmedUser();

  const unlocked = await listUnlockedAchievements(supabase, user.id);
  const unlockedIds = new Set(unlocked.map((a) => a.achievement_id));
  if (!achievementIds.every((id) => unlockedIds.has(id))) {
    return { error: "You can only showcase achievements you've unlocked." };
  }

  try {
    const profile = await updateShowcasedAchievements(supabase, user.id, achievementIds);
    revalidatePath(`/u/${profile.username}`);
  } catch (err) {
    console.error("updateShowcaseAction failed:", err);
    return { error: "Couldn't update your showcase. Try again." };
  }

  return { error: null };
}

export interface ClaimState {
  error: string | null;
  amount: number | null;
  /** Claimed already (another tab, or a stale page): the button should
   * show it claimed, not an error to retry. */
  alreadyClaimed?: boolean;
}

/** Claims the points for one already-unlocked achievement. Unlike
 * updateShowcaseAction, this needs a real row lookup rather than
 * listUnlockedAchievements' full list — it also has to know
 * claimed_at, which the showcase check never needed. */
export async function claimAchievementPointsAction(achievementId: string): Promise<ClaimState> {
  const achievement = getAchievement(achievementId);
  if (!achievement) return { error: "Invalid achievement.", amount: null };

  const { supabase, user } = await requireConfirmedUser();

  const row = await getUserAchievement(supabase, user.id, achievementId);
  if (!row) return { error: "You haven't unlocked this yet.", amount: null };
  if (row.claimed_at) return { error: "Already claimed.", amount: null, alreadyClaimed: true };

  const amount = pointsForAchievement(achievementId);
  try {
    // requireConfirmedUser() + the getUserAchievement() check above are
    // what make this claim legitimate; the writes themselves have to use
    // the service-role client because points_ledger's and
    // user_achievements' own insert/update policies were deliberately
    // dropped (0081_lock_down_points_economy.sql) — a client-writable
    // "insert your own points row" policy can't tell a real claim from a
    // forged direct API call for an arbitrary amount.
    const privileged = createServiceRoleClient();
    const { error: ledgerError } = await privileged.from("points_ledger").insert({
      user_id: user.id,
      amount,
      source_type: "achievement",
      source_id: achievementId,
    });
    // A unique-constraint conflict here means someone else's concurrent
    // claim already inserted this exact row — not a real failure, just
    // a race this user lost to their own other tab/device.
    if (ledgerError && ledgerError.code !== "23505") throw ledgerError;

    await markAchievementClaimed(privileged, user.id, achievementId);
  } catch (err) {
    console.error("claimAchievementPointsAction failed:", err);
    return { error: "Couldn't claim points. Try again.", amount: null };
  }

  return { error: null, amount };
}
