/** The community side of the SORZA score. The AI rating is the base; on
 * top of it a car earns a bonus from battle wins and other people's star
 * ratings. Nothing here is stored: the bonus is worked out from those
 * events whenever a score is read (migration 0140's build_scores mirrors
 * these exact rules in SQL, so keep the two in step).
 *
 * - Every event is worth points; each one fades by half every 30 days,
 *   so a car whose owner goes quiet drifts back toward its AI score.
 * - Points turn into score on a curve that never flattens to a wall:
 *   each gain is a little smaller than the last, but there's always more
 *   to earn. The total score still stops at 100.
 * - Ratings only ever add (a 1 or 2 star rating is worth nothing, never
 *   less than nothing). */

const DAY_MS = 24 * 60 * 60 * 1000;

export const BONUS_HALF_LIFE_DAYS = 30;

/** Points for one battle win. */
export const BATTLE_WIN_POINTS = 3;

/** Points for one star rating, by stars. */
export function starPoints(stars: number): number {
  if (stars >= 5) return 1;
  if (stars === 4) return 0.6;
  if (stars === 3) return 0.25;
  return 0;
}

/** How much an event from `at` still counts at `now`: 1 when fresh,
 * half after 30 days, a quarter after 60. Never above 1 (a clock a
 * moment behind can't make an event count double). */
export function fadeWeight(at: Date, now: Date): number {
  const ageDays = Math.max(0, now.getTime() - at.getTime()) / DAY_MS;
  return Math.pow(0.5, ageDays / BONUS_HALF_LIFE_DAYS);
}

export interface BonusEvents {
  ratings: { stars: number; at: Date }[];
  battleWins: { at: Date }[];
}

/** Total (faded) points from a car's events, as of `now`. Events after
 * `now` don't count yet. */
export function bonusPoints(events: BonusEvents, now: Date): number {
  let points = 0;
  for (const r of events.ratings) if (r.at <= now) points += starPoints(r.stars) * fadeWeight(r.at, now);
  for (const w of events.battleWins) if (w.at <= now) points += BATTLE_WIN_POINTS * fadeWeight(w.at, now);
  return points;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Points to score: 2 * ln(1 + points / 2), to two places. One 5-star
 * rating is about +0.8, a battle win about +1.8, and it keeps rising
 * (20 points is +4.8, 60 is +6.9) without ever hitting a cap of its own. */
export function bonusForPoints(points: number): number {
  if (!(points > 0)) return 0;
  return round2(2 * Math.log(1 + points / 2));
}

/** The SORZA score shown everywhere: AI score plus bonus, to two
 * places, never above 100. Unrated stays unrated. */
export function totalScore(aiScore: number | null, bonus: number): number | null {
  if (aiScore === null) return null;
  return Math.min(100, round2(aiScore + Math.max(0, bonus)));
}
