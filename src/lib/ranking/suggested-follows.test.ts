import { describe, expect, it } from "vitest";
import { rankSuggestions, seedMatch } from "./suggested-follows";

describe("seedMatch", () => {
  const seed = { category: "jdm", make: "Toyota" };
  it("ranks the same make above the same category", () => {
    expect(seedMatch({ category: "euro", make: "toyota" }, seed)).toBe(2);
    expect(seedMatch({ category: "jdm", make: "Nissan" }, seed)).toBe(1);
    expect(seedMatch({ category: "muscle", make: "Ford" }, seed)).toBe(0);
  });
  it("falls back to category when the seed has no make", () => {
    expect(seedMatch({ category: "jdm", make: null }, { category: "jdm", make: null })).toBe(1);
  });
});

describe("rankSuggestions", () => {
  const scores = new Map([
    ["a", 90],
    ["b", 70],
    ["c", 80],
  ]);
  it("orders by best build with no seed", () => {
    expect(rankSuggestions(["a", "b", "c"], scores, new Map())).toEqual(["a", "c", "b"]);
  });
  it("puts closer matches first, then best build", () => {
    expect(rankSuggestions(["a", "b", "c"], scores, new Map([["b", 2], ["c", 1]]))).toEqual(["b", "c", "a"]);
  });
});
