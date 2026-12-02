import { describe, expect, it } from "vitest";
import { parseRatingReason, RATING_REASON_MAX } from "./rating-reason";

describe("parseRatingReason", () => {
  it("treats blank as no reason", () => {
    expect(parseRatingReason("   \n ")).toEqual({ reason: null, error: null });
  });

  it("trims and collapses whitespace", () => {
    expect(parseRatingReason("  Clean   fitment,\n great wheels ")).toEqual({
      reason: "Clean fitment, great wheels",
      error: null,
    });
  });

  it("rejects anything too long", () => {
    expect(parseRatingReason("a".repeat(RATING_REASON_MAX + 1)).error).toMatch(/280/);
    expect(parseRatingReason("a".repeat(RATING_REASON_MAX)).reason).toHaveLength(RATING_REASON_MAX);
  });
});
