import type { PushPayload } from "@/lib/push/payload";

/*
 * Share SORZA (Dec 2026): post about SORZA on any social account (TikTok,
 * Instagram, YouTube, X, Facebook, Snapchat, anywhere), send a screenshot
 * as proof, and an admin who checks it grants the points (0146
 * share_proofs). Paid as an admin grant under this offer's id, so the
 * ledger pays each person once however many proofs they send.
 *
 * Announced by a one-time pop-up and one push per person. New proofs are
 * taken only while it runs; proofs already sent can still be approved
 * after it ends.
 */
export const SHARE_BONUS = {
  /** The ledger source id, and the pop-up's seen-once id. */
  id: "share_bonus_2026_12",
  points: 250,
  startsAt: "2026-12-03T00:00:00Z",
  /** 11:59pm ET Thursday Dec 10. */
  endsAt: "2026-12-11T04:59:59Z",
  /** The daily_push_log key for its one push per person, under the
   * "drop" kind (promo pushes) in a slot of its own, clear of the tee
   * drop (slot 0) and the post bonus (slot 1). */
  pushLogDay: "2026-12-03",
  pushLogSlot: 2,
} as const;

export const SHARE_BONUS_PATH = "/share-bonus";

export function isShareBonusLive(at: Date): boolean {
  const t = at.getTime();
  return t >= Date.parse(SHARE_BONUS.startsAt) && t <= Date.parse(SHARE_BONUS.endsAt);
}

/** Never pushed in its last day, so nobody opens it to an offer about to end. */
const PUSH_CUTOFF_MS = 24 * 60 * 60 * 1000;

export function isShareBonusPushDue(now: Date): boolean {
  return isShareBonusLive(now) && Date.parse(SHARE_BONUS.endsAt) - now.getTime() > PUSH_CUTOFF_MS;
}

export function shareBonusPushPayload(): PushPayload {
  return {
    title: `${SHARE_BONUS.points} points for posting about SORZA`,
    body: "Post SORZA on your TikTok, Instagram or any social, send us a screenshot, and we'll add the points.",
    url: SHARE_BONUS_PATH,
  };
}

/** Where it's been posted, as typed: optional, http(s) only, trimmed. Null
 * for blank; an error string for anything that isn't a web link. */
export function normalizeShareLink(raw: string): { link: string | null } | { error: string } {
  const value = raw.trim();
  if (!value) return { link: null };
  if (value.length > 500) return { error: "That link is too long." };
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (!url.hostname.includes(".")) return { error: "That doesn't look like a link." };
    return { link: url.toString() };
  } catch {
    return { error: "That doesn't look like a link." };
  }
}

/** Where someone is with the offer, for the reminders that bring them
 * back to it (Pulse, Store): "open" to send proof (none sent, or the last
 * was turned down), "pending" while it waits on an admin, null once paid,
 * after it ends, or before 0146 runs. */
export type ShareBonusReminder = "open" | "pending" | null;

export function shareBonusReminder(input: {
  live: boolean;
  paid: boolean;
  latestStatus: "pending" | "approved" | "rejected" | null;
}): ShareBonusReminder {
  if (input.paid) return null;
  if (input.latestStatus === "pending") return "pending";
  return input.live ? "open" : null;
}
