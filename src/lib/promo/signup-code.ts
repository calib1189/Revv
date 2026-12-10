/*
 * Signup promo codes (Dec 2026): a new account types a code where the
 * welcome screen asks "Got an invite or promo code?" and gets Coins.
 * Paid once per person by the ledger's own unique (user, source type,
 * source id), as an admin grant under the code's id, so no migration was
 * needed. Only accounts in their first week can redeem, the same window
 * as naming an inviter, so it stays a signup reward.
 *
 * SORZA300: 300 Coins, for hitting 300 users (launched 2026-12-09).
 */
export interface SignupCode {
  /** What people type, shown back to them as written here. */
  code: string;
  /** The ledger source id: one payment per person, ever. */
  id: string;
  points: number;
}

export const SIGNUP_CODES: SignupCode[] = [{ code: "SORZA300", id: "promo_code_sorza300", points: 300 }];

/** The promo code this input names, ignoring case, spaces and a leading
 * "#" or "@"; null if it isn't one. */
export function findSignupCode(input: string): SignupCode | null {
  const typed = input.replace(/\s+/g, "").replace(/^[#@]+/, "").toLowerCase();
  if (!typed) return null;
  return SIGNUP_CODES.find((c) => c.code.toLowerCase() === typed) ?? null;
}
