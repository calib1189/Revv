/** Where the feed's extra cards (today's battle, the Daily, a just-rated
 * car, an ad) go: never first, and never two in a row. The
 * feed opens on a real post, and after that there's at most one extra
 * for every five posts. They used to stack up to four deep in front of
 * the first post, with three "just rated" cards, an ad and a drop all in
 * the first ten. */
export const EXTRA_SLOTS = [2, 7, 12, 17, 22, 27] as const;

/** Each extra, in priority order, to the post index it sits in front
 * of. Extras past the last slot are left out. */
export function placeExtras<T>(extras: readonly T[]): Map<number, T> {
  const placed = new Map<number, T>();
  extras.slice(0, EXTRA_SLOTS.length).forEach((extra, i) => placed.set(EXTRA_SLOTS[i]!, extra));
  return placed;
}
