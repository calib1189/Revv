/**
 * A vote someone tapped on an entry's vote link before they had an
 * account. The link page saves the entry's id here and sends them to
 * sign up; once they're signed in with a confirmed email, the app casts
 * that vote for them (features/daily/pending-vote-claim.tsx). It's their
 * own tap being honoured, never a vote made up for them, and it never
 * replaces a vote they've already cast.
 */
export const PENDING_VOTE_COOKIE = "sorza_pending_vote";

/** Two days: long enough to sign up and confirm, short enough that a
 * stale tap doesn't land in a later day's challenge (the entry's own
 * challenge has to still be open anyway). */
export const PENDING_VOTE_MAX_AGE = 2 * 24 * 60 * 60;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isEntryId(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** The link an entrant shares: their entry's vote page, credited to them
 * as an invite. */
export function entryVotePath(entryId: string, refUsername?: string | null): string {
  return `/daily/entry/${entryId}${refUsername ? `?ref=${encodeURIComponent(refUsername)}` : ""}`;
}
