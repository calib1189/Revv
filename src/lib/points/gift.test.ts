import { describe, expect, it } from "vitest";
import { GIFT_MAX, GIFT_PRESETS, giftSourceId, parseGiftAmount } from "@/lib/points/gift";

describe("parseGiftAmount", () => {
  it("takes whole numbers, typed or picked", () => {
    expect(parseGiftAmount(750)).toBe(750);
    expect(parseGiftAmount("750")).toBe(750);
    expect(parseGiftAmount(" 2,000 ")).toBe(2000);
    expect(parseGiftAmount(GIFT_MAX)).toBe(GIFT_MAX);
  });

  it("turns down nothing, negatives, fractions, junk and too much", () => {
    for (const bad of [0, -5, 1.5, "", "abc", "12e3x", GIFT_MAX + 1, Number.NaN, null, undefined]) {
      expect(parseGiftAmount(bad)).toBeNull();
    }
  });

  it("accepts every quick pick", () => {
    for (const p of GIFT_PRESETS) expect(parseGiftAmount(p)).toBe(p);
  });
});

describe("giftSourceId", () => {
  it("is dated and different for each gift", () => {
    const at = new Date("2026-12-06T18:00:00Z");
    expect(giftSourceId(at, "a1")).toBe("gift-2026-12-06-a1");
    expect(giftSourceId(at, "a1")).not.toBe(giftSourceId(at, "b2"));
  });
});
