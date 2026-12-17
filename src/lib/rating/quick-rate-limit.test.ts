import { describe, expect, it } from "vitest";
import { quickRateGate, QUICK_RATES_PER_DAY, QUICK_RATES_PER_VISITOR } from "./quick-rate-limit";

describe("quickRateGate", () => {
  it("lets a new visitor rate and counts down what's left", () => {
    expect(quickRateGate(0, 0)).toEqual({ ok: true, remaining: QUICK_RATES_PER_VISITOR - 1 });
    expect(quickRateGate(QUICK_RATES_PER_VISITOR - 1, 10)).toEqual({ ok: true, remaining: 0 });
  });
  it("stops a visitor who has used their free ratings", () => {
    expect(quickRateGate(QUICK_RATES_PER_VISITOR, 10)).toEqual({ ok: false, reason: "visitor" });
  });
  it("stops everyone once the daily ceiling is reached", () => {
    expect(quickRateGate(0, QUICK_RATES_PER_DAY)).toEqual({ ok: false, reason: "everyone" });
  });
});
