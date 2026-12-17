/** The "your score dropped" push. The community bonus fades by half
 * every 30 days (lib/rating/score-bonus.ts), so a car whose owner isn't
 * battling or getting rated loses a little score every day. Rises are
 * pushed the moment they happen (a rating, a battle win); drops come as
 * one push a week at most, for the car that dropped the most over that
 * week, with what to do about it. Pure, for testing.
 *
 * It used to go daily for any drop that showed (0.01): with the fade,
 * that was a "your score dropped 0.03" push most days, 408 in two
 * weeks to about 77 reachable people (2026-12-16 audit). */

/** The smallest drop worth a push. */
export const SLIP_MIN = 0.25;
/** The drop is measured over this many days, and pushed at most once in
 * that many. */
export const SLIP_WINDOW_DAYS = 7;

export interface SlipCandidate {
  vehicleId: string;
  ownerId: string;
  bonusNow: number;
  bonusThen: number;
  scoreNow: number;
}

/** Per owner, their car whose bonus fell the most over the window, if
 * it fell enough to show. A car that gained (new ratings, a win) never
 * counts. */
export function biggestSlipPerOwner(cars: readonly SlipCandidate[]): Map<string, SlipCandidate & { slip: number }> {
  const best = new Map<string, SlipCandidate & { slip: number }>();
  for (const car of cars) {
    const slip = Math.round((car.bonusThen - car.bonusNow) * 100) / 100;
    if (slip < SLIP_MIN) continue;
    const current = best.get(car.ownerId);
    if (!current || slip > current.slip) best.set(car.ownerId, { ...car, slip });
  }
  return best;
}

export function slipPushBody(carName: string, slip: number, scoreNow: number): string {
  return `Your ${carName} dropped ${slip.toFixed(2)} this week, now ${scoreNow.toFixed(2)}. Win a Build Battle or post it for ratings to climb back.`;
}

/** Whether a score change since the owner last looked (the Garage Pulse)
 * is worth showing: any rise, or a drop of at least SLIP_MIN. The daily
 * fade alone would otherwise show "−0.03" on most looks. */
export function isScoreChangeWorthShowing(from: number | null, to: number | null): boolean {
  if (from === null || to === null) return false;
  const delta = Math.round((to - from) * 100) / 100;
  return delta > 0 || -delta >= SLIP_MIN;
}
