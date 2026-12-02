import { findObjectionableTerm } from "@/lib/moderation/text-filter";

export const RATING_REASON_MAX = 280;

/** Cleans up an optional "why" on a star rating: blank means none (null).
 * Returns the text to save, or an error to show. */
export function parseRatingReason(raw: string): { reason: string | null; error: null } | { reason: null; error: string } {
  const reason = raw.replace(/\s+/g, " ").trim();
  if (reason.length === 0) return { reason: null, error: null };
  if (reason.length > RATING_REASON_MAX) {
    return { reason: null, error: `Keep it to ${RATING_REASON_MAX} characters or fewer.` };
  }
  if (findObjectionableTerm(reason)) return { reason: null, error: "That isn't allowed. Please rewrite it." };
  return { reason, error: null };
}
