import { formatCents } from "@/lib/format/money";
import type { RankMovement } from "@/lib/leaderboard/movement";

/** The Garage Pulse (features/garage/pulse): what changed for you since
 * yesterday, as a few rows. Everything here is pure wording over real
 * numbers handed in; nothing is stored or made up, and a row that has
 * nothing to say is null so it never shows up empty. */

export type PulseIcon = "trophy" | "star" | "users" | "calendar" | "wrench" | "gift" | "bolt";

export interface PulseRow {
  key: string;
  icon: PulseIcon;
  title: string;
  detail: string;
  href: string;
  /** Something changed since yesterday (gets the red dot, and counts
   * toward whether the Pulse opens by itself). */
  isNew: boolean;
}

export function greetingFor(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function pulseFirstName(displayName: string | null, username: string): string {
  const first = (displayName ?? "").trim().split(/\s+/)[0];
  return first || username;
}

const places = (n: number) => `${n} ${n === 1 ? "place" : "places"}`;

export function rankRow(input: {
  rank: number;
  gapToNext: number | null;
  boardSize: number;
  boardLabel: string;
  movement: RankMovement | null;
  href: string;
}): PulseRow {
  const { rank, movement } = input;
  let title: string;
  if (movement?.kind === "up") title = `Moved up ${places(movement.places)} to No. ${rank}`;
  else if (movement?.kind === "down") title = `Slipped ${places(movement.places)} to No. ${rank}`;
  else if (movement?.kind === "new") title = `Entered the board at No. ${rank}`;
  else title = `No. ${rank} on ${input.boardLabel}`;
  const chase = input.gapToNext != null ? `${input.gapToNext.toFixed(2)} behind No. ${rank - 1}` : "Nobody's ahead of you";
  return {
    key: "rank",
    icon: "trophy",
    title,
    detail: `${chase} · ${input.boardSize} ranked`,
    href: input.href,
    isNew: movement !== null,
  };
}

export function ratingsRow(input: {
  ratings: { vehicleId: string; stars: number }[];
  vehicleNames: Map<string, string>;
  href: (vehicleId: string | null) => string;
}): PulseRow | null {
  const { ratings } = input;
  if (ratings.length === 0) return null;
  const vehicleIds = [...new Set(ratings.map((r) => r.vehicleId))];
  const average = ratings.reduce((sum, r) => sum + r.stars, 0) / ratings.length;
  const one = vehicleIds.length === 1 ? vehicleIds[0] : null;
  const where = one ? `your ${input.vehicleNames.get(one) ?? "car"}` : "your cars";
  return {
    key: "ratings",
    icon: "star",
    title: `${ratings.length} new ${ratings.length === 1 ? "rating" : "ratings"} on ${where}`,
    detail: `Average ${average.toFixed(1)} stars`,
    href: input.href(one),
    isNew: true,
  };
}

export function crewRow(input: { crewId: string; crewName: string; newMembers: number }): PulseRow | null {
  if (input.newMembers <= 0) return null;
  return {
    key: "crew",
    icon: "users",
    title: input.crewName,
    detail: `${input.newMembers} new ${input.newMembers === 1 ? "member" : "members"} joined`,
    href: `/crews/${input.crewId}`,
    isNew: true,
  };
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function dayKeyIn(timeZone: string, date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** A meet you're going to, within the next week: "Saturday, you're going
 * with 12 others". Not news (it's on your calendar), so no dot. */
export function meetRow(input: {
  meetupId: string;
  title: string;
  startsAt: string;
  othersGoing: number;
  timeZone: string;
  now: Date;
}): PulseRow | null {
  const start = new Date(input.startsAt);
  const until = start.getTime() - input.now.getTime();
  // A meet that began earlier today still counts as today until it's over
  // (the caller already drops finished ones), so only the future window is
  // checked against the week.
  if (Number.isNaN(start.getTime()) || until > WEEK_MS) return null;
  const today = dayKeyIn(input.timeZone, input.now);
  const startDay = dayKeyIn(input.timeZone, start);
  if (startDay < today) return null;
  const tomorrow = dayKeyIn(input.timeZone, new Date(input.now.getTime() + 24 * 60 * 60 * 1000));
  const when =
    startDay === today
      ? "Today"
      : startDay === tomorrow
        ? "Tomorrow"
        : new Intl.DateTimeFormat("en-US", { timeZone: input.timeZone, weekday: "long" }).format(start);
  const company =
    input.othersGoing > 0 ? ` with ${input.othersGoing} ${input.othersGoing === 1 ? "other" : "others"}` : "";
  return {
    key: "meet",
    icon: "calendar",
    title: input.title,
    detail: `${when}, you're going${company}`,
    href: `/discover/${input.meetupId}`,
    isNew: false,
  };
}

export function buildRow(input: {
  vehicleId: string;
  plannedCount: number;
  plannedCents: number;
  remainingCents: number | null;
}): PulseRow | null {
  if (input.plannedCount <= 0) return null;
  const detail =
    input.remainingCents == null
      ? `${formatCents(input.plannedCents)} planned`
      : input.remainingCents >= 0
        ? `${formatCents(input.remainingCents)} left in your budget`
        : `${formatCents(-input.remainingCents)} over budget`;
  return {
    key: "build",
    icon: "wrench",
    title: `${input.plannedCount} ${input.plannedCount === 1 ? "part" : "parts"} still planned`,
    detail,
    href: `/garage/${input.vehicleId}`,
    isNew: false,
  };
}

export function hasNews(rows: PulseRow[]): boolean {
  return rows.some((row) => row.isNew);
}
