/** Coins an admin sends someone by hand from their profile (a creator
 * deal, a thank-you, a make-good). Paid as an admin grant. */

/** Quick picks in the Send Coins menu. */
export const GIFT_PRESETS = [250, 500, 750, 1000, 2000] as const;

/** Upper bound for one gift, so a stray extra zero can't hand out a
 * fortune: 10,000 is five times the creator deal. */
export const GIFT_MAX = 10_000;

/** The amount as a whole number of Coins between 1 and GIFT_MAX, or null
 * when the input isn't one. */
export function parseGiftAmount(input: unknown): number | null {
  const n = typeof input === "string" ? Number(input.trim().replace(/,/g, "")) : input;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > GIFT_MAX) return null;
  return n;
}

/** Ledger source id for one gift. Unique per gift (the ledger allows
 * each admin_grant source id once per person), so sending the same
 * person Coins twice pays twice. */
export function giftSourceId(at: Date, nonce: string): string {
  return `gift-${at.toISOString().slice(0, 10)}-${nonce}`;
}
