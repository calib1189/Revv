/** The "your score dropped" push. The community bonus fades by half
 * every 30 days (lib/rating/score-bonus.ts), so a car whose owner isn't
 * battling or getting rated loses a little score every day. Rises are
 * pushed the moment they happen (a rating, a battle win); drops come as
 * one push a day, for the car that dropped the most since yesterday,
 * with what to do about it. Pure, for testing. */

/** The smallest drop a score can show (two places). */
export const SLIP_MIN = 0.01;
export const SLIP_WINDOW_DAYS = 1;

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
  return `Your ${carName} dropped ${slip.toFixed(2)} today, now ${scoreNow.toFixed(2)}. Win a Build Battle or post it for ratings to climb back.`;
}
