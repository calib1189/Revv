import { isQuietHour, type PushPrefs } from "@/lib/daily/notify-schedule";
import { winnerPoints, winnerTakes } from "@/lib/daily/prize";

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
};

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
export function announceCopy(challenge: ChallengeFields): { title: string; body: string } {
  const points = `${winnerPoints(challenge).toLocaleString("en-US")} points`;
  const by = challenge.sponsor_name ? `, presented by ${challenge.sponsor_name}` : "";
  return {
    title: challenge.prize ? `Win ${challenge.prize} today` : `${points} to whoever wins today`,
    body: `"${challenge.title}" just dropped on Sorza Daily${by}. Post your ride, rack up the votes, and take ${winnerTakes(challenge)}. It's over at midnight, so get in now.`,
  };
}

/** Awake hours for it: 9am to 8pm their time, outside their quiet hours. */
export function isAnnounceHour(hour: number, prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">): boolean {
  return hour >= 9 && hour <= 20 && !isQuietHour(hour, prefs);
}
