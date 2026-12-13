import { isQuietHour, type PushPrefs } from "@/lib/daily/notify-schedule";
import { isBoostedDay, prizeShort, winnerTakes } from "@/lib/daily/prize";
import { closingWords, dailyDateKey, type ClosingWords } from "@/lib/daily/day";

/** The announcement push for a custom Sorza Daily: one per person, the
 * first hour they're awake for it, leading with what the winner gets.
 * Sent by the hourly job (api/cron/daily) and logged in daily_push_log
 * as "announce" (0139), so it never goes twice. It stands in for that
 * day's usual morning push. */

type ChallengeFields = {
  title: string;
  created_by: string | null;
  prize: string | null;
  winner_points: number | null;
  sponsor_name: string | null;
  /** When it closes; a challenge running several days names the day. */
  ends_at?: string;
  /** The day it started; a later morning of a stretched challenge says
   * it's still running instead of "just dropped". */
  challenge_date?: string;
};

function closes(challenge: ChallengeFields, now: Date): ClosingWords {
  return challenge.ends_at ? closingWords(challenge.ends_at, now) : { at: "at midnight", by: "midnight", night: "tonight" };
}

/** A challenge an admin set up (or put a prize, points or sponsor on),
 * as opposed to one picked automatically from the pool. */
export function isCustomChallenge(challenge: ChallengeFields): boolean {
  return (
    challenge.created_by !== null ||
    challenge.prize !== null ||
    challenge.winner_points !== null ||
    challenge.sponsor_name !== null
  );
}

/** What the push says: the prize (or the points) first, then what to do,
 * then the deadline. */
export function announceCopy(challenge: ChallengeFields, now: Date = new Date()): { title: string; body: string } {
  const { at } = closes(challenge, now);
  const points = prizeShort(challenge);
  const by = challenge.sponsor_name ? `, presented by ${challenge.sponsor_name}` : "";
  return {
    title: challenge.prize ? `Win ${challenge.prize} today` : `${points} to whoever wins today`,
    body: `"${challenge.title}" ${challenge.challenge_date && challenge.challenge_date < dailyDateKey(now) ? "is still running" : "just dropped"} on Sorza Daily${by}. Post your ride, rack up the votes, and take ${winnerTakes(challenge)}. It's over ${at}, so get in now.`,
  };
}

/** Awake hours for it: 9am to 8pm their time, outside their quiet hours. */
export function isAnnounceHour(hour: number, prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">): boolean {
  return hour >= 9 && hour <= 20 && !isQuietHour(hour, prefs);
}

/** The midday nudge on a prize day: 12 to 1pm their time, outside their
 * quiet hours. Sent once, logged as "announce" slot 1 (no new kind, so no
 * migration). */
export function isMiddayPrizeHour(hour: number, prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">): boolean {
  return hour === 12 && !isQuietHour(hour, prefs);
}

/** A day with a prize worth a second push: an admin prize, or more Coins
 * than usual. */
export function isPrizeDay(challenge: ChallengeFields): boolean {
  return challenge.prize !== null || isBoostedDay(challenge);
}

/** What the midday push says: to someone who hasn't entered, don't miss
 * the prize; to an entrant, go get votes. */
export function middayPrizeCopy(challenge: ChallengeFields, entered: boolean, now: Date = new Date()): { title: string; body: string } {
  const { at } = closes(challenge, now);
  const takes = winnerTakes(challenge);
  if (entered) {
    return {
      title: `You're in the running for ${prizeShort(challenge)}`,
      body: `Most votes ${at} takes ${takes}. Send your vote link to friends and group chats now.`,
    };
  }
  return {
    title: `Don't miss your chance to win ${prizeShort(challenge)}`,
    body: `"${challenge.title}" ends ${at}. Enter your car, get the most votes, and take ${takes}.`,
  };
}
