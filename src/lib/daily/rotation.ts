import { CHALLENGE_POOL } from "@/lib/daily/challenge-pool";

export const CHALLENGE_ICONS = ["engine", "wheel", "steering", "seat", "gauge", "wrench", "star", "flag"] as const;
export type ChallengeIcon = (typeof CHALLENGE_ICONS)[number];

export function isChallengeIcon(value: string): value is ChallengeIcon {
  return (CHALLENGE_ICONS as readonly string[]).includes(value);
}

export interface ChallengeTemplate {
  title: string;
  description: string;
  icon: ChallengeIcon;
}

/** How many days back a title counts as "used lately": it won't be
 * picked again until it's older than this. */
export const RECENT_DAYS = 60;

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/** The challenge for a date nobody scheduled anything for, picked from
 * the whole pool (lib/daily/challenge-pool.ts). The same date always
 * gives the same pick, consecutive days jump around the pool rather than
 * running in order, and anything whose title is in `recentTitles` (the
 * last RECENT_DAYS days of real challenges, admin ones included) is
 * skipped, so a challenge doesn't come back for months. An admin can
 * still replace any day from /admin/daily; this only guarantees there's
 * always a fresh one. */
export function pickChallenge(
  dateKey: string,
  recentTitles: Iterable<string> = [],
  pool: ChallengeTemplate[] = CHALLENGE_POOL,
): ChallengeTemplate {
  const recent = new Set(recentTitles);
  const dayNumber = Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);
  const n = pool.length;
  // A step that shares no factor with n visits every challenge once
  // before any repeats, in a scrambled-looking order.
  let step = 37;
  while (gcd(step, n) !== 1) step += 1;
  const base = (((dayNumber * step) % n) + n) % n;
  for (let i = 0; i < n; i += 1) {
    const candidate = pool[(base + i) % n];
    if (!recent.has(candidate.title)) return candidate;
  }
  return pool[base];
}
