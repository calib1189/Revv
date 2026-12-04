/**
 * The For You feed's order for one viewer: every post they haven't
 * watched yet comes first, by hot score. After those come the ones they
 * already have, the one they watched longest ago first, so the video you
 * just saw goes to the back instead of the most popular one repeating at
 * the top every time. A great post you've seen never jumps ahead of one
 * you haven't.
 */
export interface ViewerRanked {
  id: string;
  score: number;
  /** Viewed before this scroll session started (see ranked-feed.ts). */
  seen: boolean;
  /** When the viewer last watched it (ms since epoch); 0 if never. */
  lastSeenAt: number;
}

export function compareForViewer(a: ViewerRanked, b: ViewerRanked): number {
  if (a.seen !== b.seen) return a.seen ? 1 : -1;
  if (a.seen && a.lastSeenAt !== b.lastSeenAt) return a.lastSeenAt - b.lastSeenAt;
  if (a.score !== b.score) return b.score - a.score;
  return a.id === b.id ? 0 : a.id < b.id ? -1 : 1;
}

/** Whether `item` comes after the last post of the previous page, in
 * compareForViewer's order. */
export function isAfterCursor(
  item: ViewerRanked,
  cursor: { postId: string; score: number; seen: boolean; lastSeenAt: number },
): boolean {
  return compareForViewer(item, { id: cursor.postId, score: cursor.score, seen: cursor.seen, lastSeenAt: cursor.lastSeenAt }) > 0;
}
