/** The evening push when a streak is about to end: how long it is, and
 * that just opening the app tonight keeps it (and opens today's garage).
 * `streak` is the run so far (today not yet counted). */
export function streakEndingBody(streak: number): string {
  return `Your ${streak}-day streak ends at midnight. Open SORZA to keep it and get today's garage.`;
}

/** The evening push for an earned garage that hasn't been opened. */
export function chestWaitingBody(): string {
  return "Today's garage is still locked. Open it to see what's inside.";
}
