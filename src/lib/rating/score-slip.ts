/** The "your score is slipping" push: the community bonus fades by half
 * every 30 days (lib/rating/score-bonus.ts), so a car whose owner stopped
 * battling and posting loses score week by week. Once a week at most,
 * an owner whose bonus has fallen noticeably hears about their car that
 * slipped the most, with what to do about it. Pure, for testing. */

/** Under this, a week's slide isn't worth a push. */
export const SLIP_MIN = 0.2;
export const SLIP_WINDOW_DAYS = 7;

export interface SlipCandidate {
  vehicleId: string;
  ownerId: string;
  bonusNow: number;
  bonusThen: number;
  scoreNow: number;
}

/** Per owner, their car whose bonus fell the most over the window, if
 * it fell by at least SLIP_MIN. A car that gained (new ratings, a win)
 * never counts. */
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
  return `Your ${carName} slipped ${slip.toFixed(2)} this week, down to ${scoreNow.toFixed(2)}. Win a Build Battle or post it for ratings to climb back.`;
}
