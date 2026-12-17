import { describe, expect, it } from "vitest";
import { EXTRA_SLOTS, placeExtras } from "./feed-extras";

describe("placeExtras", () => {
  it("never puts an extra first, and spaces them five posts apart", () => {
    const placed = placeExtras(["battle", "daily", "rated"]);
    expect([...placed.entries()]).toEqual([
      [2, "battle"],
      [7, "daily"],
      [12, "rated"],
    ]);
  });
  it("keeps the priority order and drops what doesn't fit", () => {
    const many = Array.from({ length: EXTRA_SLOTS.length + 2 }, (_, i) => i);
    const placed = placeExtras(many);
    expect(placed.size).toBe(EXTRA_SLOTS.length);
    expect(placed.get(EXTRA_SLOTS[0])).toBe(0);
  });
  it("is empty with nothing to place", () => {
    expect(placeExtras([]).size).toBe(0);
  });
});
