/** How far the pull indicator travels (px) for a finger dragged `dy` px:
 * one-to-one-ish at first, then stiffer, never past MAX_PULL, like iOS. */
export const MAX_PULL = 120;
/** Release past this (indicator px) and the page refreshes. */
export const PULL_THRESHOLD = 64;

export function pullOffset(dy: number): number {
  if (dy <= 0) return 0;
  return MAX_PULL * (1 - Math.exp(-dy / 160));
}

/** 0 → 1 as the pull approaches the point where letting go refreshes. */
export function pullProgress(offset: number): number {
  return Math.max(0, Math.min(1, offset / PULL_THRESHOLD));
}

/** Whether a touch that has moved (dx, dy) is a pull-down: mostly
 * vertical and downward, past a small dead zone. Null while it's still
 * too small to tell. */
export function classifyGesture(dx: number, dy: number): "pull" | "other" | null {
  if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return null;
  if (dy > 0 && dy > Math.abs(dx) * 1.2) return "pull";
  return "other";
}

/** Fired on window when a pull is released. A screen that refreshes
 * itself (the feed) cancels it and hands back its own refresh as
 * `promise`; otherwise the page's data is re-fetched (router.refresh). */
export const PULL_REFRESH_EVENT = "sorza:pull-refresh";
export interface PullRefreshDetail {
  /** What was pulled: a scroll box, or the page's <main>. */
  content: HTMLElement | null;
  promise: Promise<unknown> | null;
}
