/** One-time announcements, shown once per account when the app opens
 * (0122). A new id shows to everyone again; reusing one never does. */
// A new id when the program changes: points per invite (0125) shows again
// to members who saw the badge-only version.
export const INVITE_ANNOUNCEMENT = "invites_points_2026_11";

/** A prize day's takeover (more points than usual for the Daily winner):
 * once per account per day, plus once more in the last hours (lastCall)
 * for anyone still not entered. */
export function dailyBoostAnnouncement(dateKey: string, lastCall = false): string {
  return lastCall ? `daily_boost_${dateKey}_last` : `daily_boost_${dateKey}`;
}

/** The last hours of a prize day, when the takeover shows a second time. */
export const DAILY_BOOST_LAST_CALL_MS = 7 * 60 * 60 * 1000;

const DAY = 24 * 60 * 60 * 1000;

/** A pop-up post (0137): seen once per account, keyed by the post. */
export function postAnnouncement(postId: string): string {
  return `post_${postId}`;
}

/** How long a pop-up post keeps popping up for people who haven't seen it. */
export const POST_ANNOUNCEMENT_DAYS = 7;

export function postAnnouncementUntil(now: number): string {
  return new Date(now + POST_ANNOUNCEMENT_DAYS * DAY).toISOString();
}

/** A brand-new account has just had the welcome screen and the tour, so
 * the invite promo waits for their next day. */
export function isAnnouncementAgeReady(profileCreatedAt: string, now: number): boolean {
  return now - new Date(profileCreatedAt).getTime() >= DAY;
}

/** Screens the promo never covers: signing in, the legal pages, and the
 * invite screens themselves. */
const BLOCKED_PREFIXES = [
  "/login",
  "/signup",
  "/auth",
  "/forgot-password",
  "/reset-password",
  "/legal",
  "/welcome",
  "/invite",
  "/join",
];

export function isAnnouncementBlockedPath(pathname: string): boolean {
  return BLOCKED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}
