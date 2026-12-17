/** Free ratings one visitor (by network address) gets on /rate per 24 hours. */
export const QUICK_RATES_PER_VISITOR = 3;
/** Ratings the whole /rate page may run per 24 hours: a ceiling on AI spend. */
export const QUICK_RATES_PER_DAY = 1500;

export type QuickRateGate = { ok: true; remaining: number } | { ok: false; reason: "visitor" | "everyone" };

/** Whether one more /rate rating may run, from the last 24 hours' counts. */
export function quickRateGate(visitorCount: number, everyoneCount: number): QuickRateGate {
  if (everyoneCount >= QUICK_RATES_PER_DAY) return { ok: false, reason: "everyone" };
  if (visitorCount >= QUICK_RATES_PER_VISITOR) return { ok: false, reason: "visitor" };
  return { ok: true, remaining: QUICK_RATES_PER_VISITOR - visitorCount - 1 };
}
