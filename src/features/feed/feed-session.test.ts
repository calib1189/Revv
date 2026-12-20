import { describe, expect, it } from "vitest";
import type { PostCardData } from "@/features/feed/post-card";
import {
  FEED_RESUME_MS,
  newPostsOnly,
  reconcileToggle,
  resumableSnapshot,
  viewerKey,
  type FeedSnapshot,
} from "@/features/feed/feed-session";

const post = (id: string, authorId = "author") => ({ post: { id }, authorId }) as unknown as PostCardData;

function snap(overrides: Partial<FeedSnapshot> = {}): FeedSnapshot {
  return {
    viewer: viewerKey(true, "me"),
    posts: [post("a"), post("b"), post("c")],
    hasMore: true,
    category: null,
    refreshedOnce: false,
    scrolled: true,
    skip: [],
    battleId: null,
    battleDone: false,
    anchorId: "b",
    anchorOffset: 0,
    scrollTop: 800,
    savedAt: 1_000,
    ...overrides,
  };
}

const none = new Set<string>();

describe("resumableSnapshot", () => {
  it("picks the feed back up for the same viewer, recently", () => {
    const out = resumableSnapshot(snap(), viewerKey(true, "me"), 1_000 + FEED_RESUME_MS, none, none);
    expect(out?.anchorId).toBe("b");
    expect(out?.posts.map((p) => p.post.id)).toEqual(["a", "b", "c"]);
  });

  it("starts fresh for another account, signed out, or after a while", () => {
    expect(resumableSnapshot(snap(), viewerKey(true, "other"), 1_000, none, none)).toBeNull();
    expect(resumableSnapshot(snap(), viewerKey(false, null), 1_000, none, none)).toBeNull();
    expect(resumableSnapshot(snap(), viewerKey(true, "me"), 1_001 + FEED_RESUME_MS, none, none)).toBeNull();
    expect(resumableSnapshot(null, viewerKey(true, "me"), 1_000, none, none)).toBeNull();
  });

  it("leaves out posts deleted and authors blocked since", () => {
    const saved = snap({ posts: [post("a"), post("b", "troll"), post("c")], anchorId: "c" });
    const out = resumableSnapshot(saved, viewerKey(true, "me"), 1_000, new Set(["a"]), new Set(["troll"]));
    expect(out?.posts.map((p) => p.post.id)).toEqual(["c"]);
    expect(out?.anchorId).toBe("c");
  });

  it("goes to the top when the post it was on is gone", () => {
    const out = resumableSnapshot(snap(), viewerKey(true, "me"), 1_000, new Set(["b"]), none);
    expect(out?.anchorId).toBeNull();
    expect(out?.scrollTop).toBe(0);
  });

  it("starts fresh when nothing is left", () => {
    expect(resumableSnapshot(snap(), viewerKey(true, "me"), 1_000, new Set(["a", "b", "c"]), none)).toBeNull();
  });
});

describe("reconcileToggle", () => {
  it("shows the render as is when the viewer did nothing", () => {
    expect(reconcileToggle(false, 4, undefined)).toEqual({ on: false, count: 4 });
  });

  it("applies a like the older render doesn't know about", () => {
    expect(reconcileToggle(false, 4, true)).toEqual({ on: true, count: 5 });
    expect(reconcileToggle(true, 5, false)).toEqual({ on: false, count: 4 });
  });

  it("doesn't count it twice when the render already has it", () => {
    expect(reconcileToggle(true, 5, true)).toEqual({ on: true, count: 5 });
  });

  it("never goes below zero", () => {
    expect(reconcileToggle(true, 0, false)).toEqual({ on: false, count: 0 });
  });
});

describe("newPostsOnly", () => {
  it("drops posts already in the list", () => {
    expect(newPostsOnly([post("a"), post("b")], [post("b"), post("c")]).map((p) => p.post.id)).toEqual(["c"]);
    expect(newPostsOnly([post("a")], [post("a")])).toEqual([]);
  });
});
