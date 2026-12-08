import { describe, expect, it } from "vitest";
import { FRESH_MS, needsRefresh } from "@/components/shell/refresh-on-visit";

describe("needsRefresh", () => {
  it("leaves a just-rendered page alone", () => {
    expect(needsRefresh(1_000, 1_000 + FRESH_MS)).toBe(false);
  });
  it("refreshes a kept or preloaded copy", () => {
    expect(needsRefresh(1_000, 1_000 + FRESH_MS + 1)).toBe(true);
    expect(needsRefresh(0, 10 * 60_000)).toBe(true);
  });
});
