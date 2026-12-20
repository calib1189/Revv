import type { PostCardData } from "@/features/feed/post-card";
import type { VehicleCategory } from "@/lib/vehicles/category";

// What the feed remembers for the rest of this visit. Module state: it
// lives until the page reloads, and never on the server (only client
// effects and handlers write it).
//
// The feed is a route page, so opening a post, a profile or a car and
// coming back remounts it from the props cached with the route: the
// first eight posts, at the top, with the likes, saves and follows they
// had when that page was rendered. That's the feed "jumping back to the
// start" and a heart you just filled showing empty again.

/** How long a feed you left is picked up where you were. Matches the
 * router's staleTimes (next.config.ts): after that the route renders a
 * fresh feed, and that's what shows. */
export const FEED_RESUME_MS = 10 * 60 * 1000;

/** On each post's slide (swipe-slide.tsx): its id, to come back to. */
export const FEED_ANCHOR_ATTR = "data-feed-anchor";

/** The posts in `next` that aren't already in `current`. */
export function newPostsOnly<T extends { post: { id: string } }>(current: readonly T[], next: readonly T[]): T[] {
  const seen = new Set(current.map((p) => p.post.id));
  return next.filter((p) => !seen.has(p.post.id));
}

export interface FeedSnapshot {
  /** Who it was for: signed in or out, and which account. */
  viewer: string;
  posts: PostCardData[];
  hasMore: boolean;
  category: VehicleCategory | null;
  refreshedOnce: boolean;
  scrolled: boolean;
  skip: string[];
  battleId: string | null;
  battleDone: boolean;
  /** The post at (or just above) the top of the screen, and how far past
   * its top the feed was scrolled: an extra card on screen is "one slide
   * past" the post before it. */
  anchorId: string | null;
  anchorOffset: number;
  /** Used when there's no post to anchor to. */
  scrollTop: number;
  savedAt: number;
}

let snapshot: FeedSnapshot | null = null;
const forgottenPosts = new Set<string>();
const forgottenAuthors = new Set<string>();

export function viewerKey(isAuthenticated: boolean, username: string | null): string {
  return isAuthenticated ? `user:${username ?? ""}` : "guest";
}

export function saveFeedSnapshot(next: FeedSnapshot) {
  snapshot = next;
}

/** The feed to pick back up, or null to start from the props. */
export function takeFeedSnapshot(viewer: string, now: number): FeedSnapshot | null {
  return resumableSnapshot(snapshot, viewer, now, forgottenPosts, forgottenAuthors);
}

/** Pure part of takeFeedSnapshot: right viewer, recent enough, and without
 * posts deleted or authors blocked since (from a post's own page). */
export function resumableSnapshot(
  saved: FeedSnapshot | null,
  viewer: string,
  now: number,
  deletedPosts: ReadonlySet<string>,
  blockedAuthors: ReadonlySet<string>,
): FeedSnapshot | null {
  if (!saved || saved.viewer !== viewer || now - saved.savedAt > FEED_RESUME_MS) return null;
  const posts = saved.posts.filter((p) => !deletedPosts.has(p.post.id) && !blockedAuthors.has(p.authorId));
  if (posts.length === 0) return null;
  const anchorKept = saved.anchorId !== null && posts.some((p) => p.post.id === saved.anchorId);
  return {
    ...saved,
    posts,
    anchorId: anchorKept ? saved.anchorId : null,
    // The anchor post is gone: the top is the one place still certain.
    scrollTop: anchorKept || saved.anchorId === null ? saved.scrollTop : 0,
  };
}

/** Deleted from its own page: a feed picked back up leaves it out. */
export function forgetFeedPost(postId: string) {
  forgottenPosts.add(postId);
}

/** Blocked from a post's own page: likewise for everything of theirs. */
export function forgetFeedAuthor(authorId: string) {
  forgottenAuthors.add(authorId);
}

// Likes, saves and follows done this visit. A card remounted from an
// older render (the cached feed, a post page opened from it) starts from
// what you did, not from what that render said.

const liked = new Map<string, boolean>();
const saved = new Map<string, boolean>();
const followed = new Set<string>();
const followListeners = new Set<() => void>();

/** The on/off state and count to show, given what a render said and what
 * the viewer did since (undefined: nothing). When the render already
 * includes the viewer's change, the count is left alone. */
export function reconcileToggle(
  renderedOn: boolean,
  renderedCount: number,
  done: boolean | undefined,
): { on: boolean; count: number } {
  if (done === undefined || done === renderedOn) return { on: renderedOn, count: renderedCount };
  return { on: done, count: Math.max(0, renderedCount + (done ? 1 : -1)) };
}

export function likedThisVisit(postId: string): boolean | undefined {
  return liked.get(postId);
}

export function noteLiked(postId: string, value: boolean) {
  liked.set(postId, value);
}

export function savedThisVisit(postId: string): boolean | undefined {
  return saved.get(postId);
}

export function noteSaved(postId: string, value: boolean) {
  saved.set(postId, value);
}

export function noteFollowed(authorId: string, value: boolean) {
  if (value) followed.add(authorId);
  else followed.delete(authorId);
  for (const listener of followListeners) listener();
}

export function followedThisVisit(authorId: string): boolean {
  return followed.has(authorId);
}

export function subscribeFollowed(listener: () => void): () => void {
  followListeners.add(listener);
  return () => {
    followListeners.delete(listener);
  };
}
