import { describe, expect, it } from "vitest";
import { classifyGesture, MAX_PULL, PULL_THRESHOLD, pullOffset, pullProgress } from "./pull-refresh";

describe("pull to refresh", () => {
  it("resists the further you pull and never passes the max", () => {
    expect(pullOffset(0)).toBe(0);
    expect(pullOffset(-40)).toBe(0);
    expect(pullOffset(40)).toBeGreaterThan(15);
    expect(pullOffset(2000)).toBeLessThanOrEqual(MAX_PULL);
    expect(pullOffset(200) - pullOffset(100)).toBeLessThan(pullOffset(100) - pullOffset(0));
  });

  it("needs a deliberate pull to reach the refresh point", () => {
    expect(pullProgress(pullOffset(60))).toBeLessThan(1);
    expect(pullProgress(pullOffset(200))).toBe(1);
    expect(pullProgress(PULL_THRESHOLD)).toBe(1);
  });

  it("only counts a mostly downward drag", () => {
    expect(classifyGesture(2, 4)).toBeNull();
    expect(classifyGesture(3, 30)).toBe("pull");
    expect(classifyGesture(30, 20)).toBe("other");
    expect(classifyGesture(0, -30)).toBe("other");
  });
});
