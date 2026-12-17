import { DAILY_TIME_ZONE } from "@/lib/daily/day";

/** The Sorza Daily push rules, kept pure so they're tested on their own.
 * The hourly job (api/cron/daily) asks this, per person, what — if
 * anything — they should get right now.
 *
 * At most one morning push and one evening push a day, never during the
 * person's quiet hours, and never for something they've already done.
 * Vote alerts are separate: at most three a day, three hours apart. */

export interface PushPrefs {
  dailyChallenge: boolean;
  dailyResults: boolean;
  dailyVotes: boolean;
  rateRide: boolean;
  quietHours: boolean;
  /** Local hour quiet hours start (0-23). */
  quietStart: number;
  /** Local hour quiet hours end (0-23). */
  quietEnd: number;
}

export interface DayState {
  /** Entered or voted in yesterday's challenge. */
  participatedYesterday: boolean;
  /** Their best place yesterday, if they placed. */
  placeYesterday: number | null;
  /** Whether yesterday's challenge produced a winner at all (no votes
   * means no podium, and nothing to announce). */
  yesterdayHadWinner: boolean;
  enteredToday: boolean;
  ratedRidesToday: boolean;
  /** Whether Rate the Ride has any cars for them today. */
  ridesAvailable: boolean;
  /** Minutes until today's challenge closes. */
  minutesLeft: number;
  /** Their live streak (lib/daily/streak.ts), if it was loaded. */
  streak?: number;
  /** Shown up today for the streak: the Daily, or a battle vote. */
  showedUpToday?: boolean;
  /** An earned streak chest they haven't opened. */
  chestUnopened?: boolean;
}

export type ScheduledKind = "morning" | "evening";
export type DailyPushCategory = "daily_challenge" | "daily_results" | "daily_votes" | "rate_ride";

export interface ScheduledPush {
  kind: ScheduledKind;
  category: DailyPushCategory;
  variant: "live" | "results" | "placed" | "reminder" | "rides" | "streak" | "chest";
}

/** A streak this long is worth warning about before it ends. */
export const STREAK_WARNING_MIN = 2;

const MORNING_HOUR = 9;
const MORNING_LAST_HOUR = 12;
const EVENING_HOUR = 19;
const EVENING_LAST_HOUR = 22;
/** Don't remind someone about a challenge that's about to close anyway. */
const MIN_MINUTES_LEFT_FOR_REMINDER = 45;

export function isQuietHour(hour: number, prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">): boolean {
  if (!prefs.quietHours || prefs.quietStart === prefs.quietEnd) return false;
  return prefs.quietStart < prefs.quietEnd
    ? hour >= prefs.quietStart && hour < prefs.quietEnd
    : hour >= prefs.quietStart || hour < prefs.quietEnd;
}

/** The local hour (0-23) for a person, from their saved time zone. People
 * whose zone we don't know yet are treated as Central, Sorza's home zone. */
export function localHourIn(timeZone: string | null, now: Date = new Date()): number {
  const zone = timeZone || DAILY_TIME_ZONE;
  try {
    return Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", hour: "2-digit" }).format(now));
  } catch {
    return Number(
      new Intl.DateTimeFormat("en-US", { timeZone: DAILY_TIME_ZONE, hourCycle: "h23", hour: "2-digit" }).format(now),
    );
  }
}

export function decideScheduledPush({
  localHour,
  prefs,
  sent,
  state,
}: {
  localHour: number;
  prefs: PushPrefs;
  /** Which scheduled pushes they've already had today. */
  sent: Set<ScheduledKind>;
  state: DayState;
}): ScheduledPush | null {
  if (isQuietHour(localHour, prefs)) return null;

  const morningStart = prefs.quietHours && prefs.quietEnd > MORNING_HOUR && prefs.quietEnd <= MORNING_LAST_HOUR
    ? prefs.quietEnd
    : MORNING_HOUR;
  if (!sent.has("morning") && localHour >= morningStart && localHour <= MORNING_LAST_HOUR) {
    if (state.participatedYesterday && prefs.dailyResults && (state.placeYesterday || state.yesterdayHadWinner)) {
      return { kind: "morning", category: "daily_results", variant: state.placeYesterday ? "placed" : "results" };
    }
    if (prefs.dailyChallenge && !state.enteredToday) {
      return { kind: "morning", category: "daily_challenge", variant: "live" };
    }
    return null;
  }

  if (!sent.has("evening") && localHour >= EVENING_HOUR && localHour <= EVENING_LAST_HOUR) {
    if (state.minutesLeft < MIN_MINUTES_LEFT_FOR_REMINDER) return null;
    // A streak about to end is the strongest reason to open the app, so
    // it takes the evening slot first; then a chest still closed.
    if (prefs.dailyChallenge && !state.showedUpToday && (state.streak ?? 0) >= STREAK_WARNING_MIN) {
      return { kind: "evening", category: "daily_challenge", variant: "streak" };
    }
    if (prefs.dailyChallenge && state.chestUnopened) {
      return { kind: "evening", category: "daily_challenge", variant: "chest" };
    }
    // The plain reminders are one a day at most: not after a morning
    // push, and not to someone who already opened the app today. About
    // 2.5 pushes a day per person was too many (2026-12-16 audit); the
    // streak and garage ones above are about their own stuff, so stay.
    if (sent.has("morning") || state.showedUpToday) return null;
    if (!state.enteredToday) {
      return prefs.dailyChallenge ? { kind: "evening", category: "daily_challenge", variant: "reminder" } : null;
    }
    if (prefs.rateRide && state.ridesAvailable && !state.ratedRidesToday) {
      return { kind: "evening", category: "rate_ride", variant: "rides" };
    }
  }
  return null;
}

/** The "your car got passed" push (features/leaderboard/notify-rank-drops)
 * and the add-a-car / rate-your-car nudges (lib/onboarding/nudges) go out
 * in the afternoon, between the morning and evening Daily pushes, so they
 * never land on top of either. */
const AFTERNOON_HOUR = 15;
const AFTERNOON_LAST_HOUR = 18;

/** Whether the evening push could go to someone this hour: the hourly
 * job only loads streaks for these people. */
export function isEveningPushHour(
  localHour: number,
  prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">,
): boolean {
  return localHour >= EVENING_HOUR && localHour <= EVENING_LAST_HOUR && !isQuietHour(localHour, prefs);
}

export function isAfternoonPushHour(
  localHour: number,
  prefs: Pick<PushPrefs, "quietHours" | "quietStart" | "quietEnd">,
): boolean {
  return localHour >= AFTERNOON_HOUR && localHour <= AFTERNOON_LAST_HOUR && !isQuietHour(localHour, prefs);
}

const VOTE_ALERT_GAP_MS = 3 * 60 * 60 * 1000;
export const MAX_VOTE_ALERTS_PER_DAY = 3;

export function mayNotifyVote({
  prefs,
  localHour,
  sentTodayAt,
  now,
}: {
  prefs: PushPrefs;
  localHour: number;
  sentTodayAt: Date[];
  now: Date;
}): boolean {
  if (!prefs.dailyVotes || isQuietHour(localHour, prefs)) return false;
  if (sentTodayAt.length >= MAX_VOTE_ALERTS_PER_DAY) return false;
  return sentTodayAt.every((t) => now.getTime() - t.getTime() >= VOTE_ALERT_GAP_MS);
}
