import type { PushPayload } from "@/lib/push/payload";

/*
 * Invite challenge (Dec 2026): bring one friend who adds their car and
 * earn a bonus. Paid only while the challenge runs, once per person, as an
 * admin grant under this challenge's id, on top of the usual referral
 * Coins (lib/invites/rewards.ts). Paid when the invite counts
 * (features/invites/pay.ts), so an empty sign-up earns nothing.
 *
 * Announced by one push per person (features/promo/notify-invite-challenge.ts).
 */
export const INVITE_CHALLENGE = {
  /** The ledger source id: one bonus per person, ever. */
  id: "invite_challenge_2026_12",
  points: 150,
  startsAt: "2026-12-07T00:00:00Z",
  /** Three days: 11:59pm ET Wednesday Dec 9. */
  endsAt: "2026-12-10T04:59:59Z",
  /** The daily_push_log key for its one push per person, under the
   * "drop" kind (promo pushes) in a slot of its own: tee drop 0, post
   * bonus 1, share bonus 2. */
  pushLogDay: "2026-12-07",
  pushLogSlot: 3,
} as const;

export const INVITE_CHALLENGE_PATH = "/invite";

export function isInviteChallengeLive(at: Date): boolean {
  const t = at.getTime();
  return t >= Date.parse(INVITE_CHALLENGE.startsAt) && t <= Date.parse(INVITE_CHALLENGE.endsAt);
}

/** Never pushed in its last day, so there's time left to bring someone
 * in after hearing about it. */
const PUSH_CUTOFF_MS = 24 * 60 * 60 * 1000;

export function isInviteChallengePushDue(now: Date): boolean {
  return isInviteChallengeLive(now) && Date.parse(INVITE_CHALLENGE.endsAt) - now.getTime() > PUSH_CUTOFF_MS;
}

/** "Dec 9", the last day, as people read it (Eastern). */
export function inviteChallengeLastDay(): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric" }).format(
    new Date(INVITE_CHALLENGE.endsAt),
  );
}

export function inviteChallengePushPayload(): PushPayload {
  return {
    title: `Invite 1 friend, get ${INVITE_CHALLENGE.points} Coins`,
    body: `Bring a friend to SORZA by ${inviteChallengeLastDay()} and get ${INVITE_CHALLENGE.points} Coins. Tap to share your link.`,
    url: INVITE_CHALLENGE_PATH,
  };
}
