import { MEETUP_GRACE_MS } from "@/lib/meetups/attendance";

/**
 * Repeating meets. A host posts once ("every Saturday", "first Saturday
 * of the month") and the meet's start moves on to its next date by
 * itself. Dates are worked out on the meet's own local wall clock, in
 * the time zone it was posted from, so 9am stays 9am across daylight
 * saving changes.
 */
export const MEETUP_REPEATS = ["weekly", "biweekly", "monthly"] as const;
export type MeetupRepeat = (typeof MEETUP_REPEATS)[number];

export function isMeetupRepeat(value: unknown): value is MeetupRepeat {
  return typeof value === "string" && (MEETUP_REPEATS as readonly string[]).includes(value);
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

interface Wall {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    formatters.set(tz, f);
  }
  return f;
}

function wallClock(ms: number, tz: string): Wall {
  const parts: Record<string, number> = {};
  for (const p of formatterFor(tz).formatToParts(new Date(ms))) {
    if (p.type !== "literal") parts[p.type] = Number(p.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    hour: parts.hour === 24 ? 0 : parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

function wallAsUtc(w: Wall): number {
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
}

/** The instant a local wall-clock time happens in `tz`. */
function fromWall(w: Wall, tz: string): number {
  const guess = wallAsUtc(w);
  const offsetAt = (ms: number) => wallAsUtc(wallClock(ms, tz)) - Math.floor(ms / 1000) * 1000;
  let t = guess - offsetAt(guess);
  const corrected = guess - offsetAt(t);
  if (corrected !== t) t = corrected;
  return t;
}

/** Day of week (0 = Sunday) of a calendar date. */
function weekdayOf(year: number, month: number, day: number): number {
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** Which of the month's weekdays a date is: 1-4, or 5 for "the last". */
function weekOfMonth(day: number): number {
  return Math.min(5, Math.ceil(day / 7));
}

/** The day of the month of the nth (1-4) or last (5) given weekday. */
function nthWeekday(year: number, month: number, weekday: number, n: number): number {
  const first = 1 + ((weekday - weekdayOf(year, month, 1) + 7) % 7);
  if (n < 5) return first + (n - 1) * 7;
  let day = first;
  while (day + 7 <= daysInMonth(year, month)) day += 7;
  return day;
}

/** The kth occurrence (k = 0 is the first) as an instant. */
function occurrence(startMs: number, repeat: MeetupRepeat, tz: string, k: number): number {
  const start = wallClock(startMs, tz);
  if (repeat === "monthly") {
    const monthIndex = start.year * 12 + (start.month - 1) + k;
    const year = Math.floor(monthIndex / 12);
    const month = (monthIndex % 12) + 1;
    const day = nthWeekday(year, month, weekdayOf(start.year, start.month, start.day), weekOfMonth(start.day));
    return fromWall({ ...start, year, month, day }, tz);
  }
  const step = repeat === "weekly" ? 7 : 14;
  const date = new Date(Date.UTC(start.year, start.month - 1, start.day + step * k));
  return fromWall(
    { ...start, year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() },
    tz,
  );
}

/**
 * The occurrence a meet is on now: the first one that isn't over yet
 * (still inside its grace window counts). A one-off meet, or one with no
 * usable time zone, is just its own start.
 */
export function nextOccurrence(
  startsAt: string,
  repeat: MeetupRepeat | null,
  tz: string | null,
  now: number = Date.now(),
  graceMs: number = MEETUP_GRACE_MS,
): string {
  const startMs = Date.parse(startsAt);
  if (!repeat || !tz || !isValidTimeZone(tz) || startMs + graceMs > now) return startsAt;

  const periodMs = repeat === "weekly" ? 7 * 864e5 : repeat === "biweekly" ? 14 * 864e5 : 28 * 864e5;
  // Start a step short of the estimate; the loop walks forward from there.
  let k = Math.max(0, Math.floor((now - graceMs - startMs) / periodMs) - 1);
  for (let guard = 0; guard < 400; guard += 1, k += 1) {
    const t = occurrence(startMs, repeat, tz, k);
    if (t + graceMs > now) return new Date(t).toISOString();
  }
  return startsAt;
}

const ORDINALS = ["First", "Second", "Third", "Fourth", "Last"];

/** "Every Saturday", "Every other Saturday", "First Saturday of every month". */
export function repeatLabel(startsAt: string, repeat: MeetupRepeat, tz: string | null): string {
  const zone = tz && isValidTimeZone(tz) ? tz : "UTC";
  const ms = Date.parse(startsAt);
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long" }).format(new Date(ms));
  if (repeat === "weekly") return `Every ${weekday}`;
  if (repeat === "biweekly") return `Every other ${weekday}`;
  return `${ORDINALS[weekOfMonth(wallClock(ms, zone).day) - 1]} ${weekday} of every month`;
}
