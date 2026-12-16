import { describe, expect, it } from "vitest";
import { keepFirstPost } from "@/features/feed/keep-first-post";

const p = (id: string, likes = 0) => ({ post: { id }, likes });

describe("keepFirstPost", () => {
  it("keeps the post on screen first, then the fresh ones", () => {
    expect(keepFirstPost([p("a"), p("b")], [p("c"), p("d")]).map((x) => x.post.id)).toEqual(["a", "c", "d"]);
  });

  it("uses the fresh copy of the post on screen and doesn't list it twice", () => {
    const out = keepFirstPost([p("a", 1)], [p("c"), p("a", 5)]);
    expect(out.map((x) => x.post.id)).toEqual(["a", "c"]);
    expect(out[0].likes).toBe(5);
  });

  it("takes the fresh list as is when nothing was shown, or nothing came back", () => {
    expect(keepFirstPost([], [p("c")]).map((x) => x.post.id)).toEqual(["c"]);
    expect(keepFirstPost([p("a")], [])).toEqual([]);
  });
});
