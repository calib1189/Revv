import type { RankTier } from "@/lib/rating/rank";
import { getAchievement } from "@/lib/achievements/catalog";

/*
 * What playing earns. Set (Nov 2026) so a Legendary cosmetic (2,200
 * points) took about three months of showing up every day, or a points
 * pack: earned points should feel like progress, not a free store.
 * economy.test.ts holds the numbers to that.
 *
 * Raised about 1.5x on 2026-12-10: single-digit rewards felt pointless.
 * A player who never misses a day now earns ~19 a day from the Daily,
 * ~48 a week from challenges, and several hundred more over time from
 * achievements, so a Legendary takes four to six weeks of daily play
 * instead of three months.
 */

/** Rarer tier, more points: Cosmic is 20x Bronze, following the real
 * score gaps in RANK_TIERS rather than an even curve. */
const TIER_POINTS: Record<RankTier, number> = {
  bronze: 3,
  copper: 5,
  iron: 6,
  silver: 9,
  gold: 12,
  platinum: 18,
  emerald: 24,
  diamond: 33,
  ruby: 45,
  cosmic: 60,
};

/** Fallback only: every real catalog entry sets its own `points`
 * (catalog.test.ts enforces this). */
const FALLBACK_POINTS = 2;

/** Every non-tier achievement's value is hand-set in the catalog against
 * a 2 (trivial, one-time) / 4 (early progress) / 7 (real engagement) /
 * 12 (dedicated effort) / 20 (elite, rare) ladder: a read on what each
 * one actually asks for. Tier milestones use TIER_POINTS instead. */
export function pointsForAchievement(achievementId: string): number {
  const achievement = getAchievement(achievementId);
  if (achievement?.tier) return TIER_POINTS[achievement.tier];
  // The catalog keeps the 2/4/7/12/20 ladder (medal shapes read it);
  // what's paid is 1.5x that since Dec 2026.
  return Math.round((achievement?.points ?? FALLBACK_POINTS) * 1.5);
}

/** Flat per weekly challenge, so whichever ones are live are all worth
 * finishing. */
export const CHALLENGE_COMPLETION_POINTS = 12;

/** Sorza Daily. Each is paid at most once per person per day (the
 * ledger's unique key), so only coming back tomorrow earns more.
 * Placing is the big one; taking part is modest on purpose. */
export const DAILY_POINTS = {
  entered: 9,
  voted: 5,
  ratedRides: 5,
  place: { 1: 40, 2: 25, 3: 15 } as Record<number, number>,
};

/** Restoring a lost streak (lib/streak/repair.ts). The price of the
 * smallest points pack ($0.99), like an instant re-rate: worth paying
 * for a long streak, not something to do every week. */
export const STREAK_REPAIR_POINTS = 100;

/** Build Battle. Voting pays like voting in the Daily; picking the
 * winner adds a little; a win pays the car's owner, an upset (the crowd
 * picked the car SORZA scored lower) like finishing first in the Daily.
 * Each is paid once per day through the ledger's unique key. */
export const BATTLE_POINTS = {
  voted: 5,
  calledIt: 3,
  win: 25,
  upsetWin: 40,
};

/** Sharing a car's score to TikTok, once per car (0141). Deliberately far
 * above everything else here: a post on TikTok is the one thing that
 * brings new people in. SORZA can't see whether the post actually went
 * up, only that the share sheet was used, which is why it pays once per
 * car and never again for that car. */
export const TIKTOK_SHARE_POINTS = 250;
