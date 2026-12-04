import { describe, expect, it } from "vitest";
import { compareForViewer, isAfterCursor, type ViewerRanked } from "@/lib/ranking/seen-order";

const item = (id: string, score: number, lastSeenAt = 0): ViewerRanked => ({ id, score, seen: lastSeenAt > 0, lastSeenAt });
const ids = (items: ViewerRanked[]) => items.map((i) => i.id);

describe("compareForViewer", () => {
  it("puts every post the viewer hasn't seen before any they have, however well the seen one scores", () => {
    const sorted = [item("seen-hot", 90, 100), item("new-cold", 2), item("new-warm", 40), item("seen-cold", 1, 50)].sort(compareForViewer);
    expect(ids(sorted.slice(0, 2))).toEqual(["new-warm", "new-cold"]);
  });

  it("rotates watched posts: the one watched longest ago comes first, whatever its score", () => {
    const sorted = [item("just-watched-hot", 90, 300), item("old-cold", 1, 100), item("mid", 40, 200)].sort(compareForViewer);
    expect(ids(sorted)).toEqual(["old-cold", "mid", "just-watched-hot"]);
  });

  it("breaks score ties by id so the order is total", () => {
    expect(ids([item("b", 5), item("a", 5)].sort(compareForViewer))).toEqual(["a", "b"]);
  });
});

describe("isAfterCursor", () => {
  const all = [item("u1", 50), item("u2", 10), item("s1", 80, 100), item("s2", 20, 200)].sort(compareForViewer);
  const after = (cursor: { postId: string; score: number; seen: boolean; lastSeenAt: number }) =>
    ids(all.filter((i) => isAfterCursor(i, cursor)));

  it("continues through the rest of the unseen posts, then the seen ones", () => {
    expect(after({ postId: "u1", score: 50, seen: false, lastSeenAt: 0 })).toEqual(["u2", "s1", "s2"]);
  });

  it("never goes back to unseen posts once the page reached the seen ones", () => {
    expect(after({ postId: "s1", score: 80, seen: true, lastSeenAt: 100 })).toEqual(["s2"]);
  });
});
