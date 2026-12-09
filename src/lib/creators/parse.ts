/** "15", "15%", "12.5" → basis points (1500, 1250). Null if it isn't a
 * percentage from 0 to 100. */
export function parsePercentToBps(input: string): number | null {
  const value = input.trim().replace(/%$/, "").trim();
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value)) return null;
  const bps = Math.round(Number(value) * 100);
  return bps >= 0 && bps <= 10000 ? bps : null;
}

/** "$12.50", "12.5", "1,200" → cents (1250, 1250, 120000). Null unless
 * it's a positive amount up to $100,000. */
export function parseDollarsToCents(input: string): number | null {
  const value = input.trim().replace(/^\$/, "").replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  const cents = Math.round(Number(value) * 100);
  return cents > 0 && cents <= 10_000_000 ? cents : null;
}

/** A creator invite code: lowercase letters, numbers and underscores,
 * 3 to 24 long (the same shape as a username). */
export function parseRefCode(input: string): string | null {
  const value = input.trim().replace(/^@+/, "").toLowerCase();
  return /^[a-z0-9_]{3,24}$/.test(value) ? value : null;
}
