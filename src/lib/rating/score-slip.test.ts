import { describe, expect, it } from "vitest";
import { biggestSlipPerOwner, isScoreChangeWorthShowing, slipPushBody } from "@/lib/rating/score-slip";

const car = (vehicleId: string, ownerId: string, bonusThen: number, bonusNow: number) => ({
  vehicleId,
  ownerId,
  bonusThen,
  bonusNow,
  scoreNow: 90 + bonusNow,
});

describe("biggestSlipPerOwner", () => {
  it("picks each owner's car that dropped the most", () => {
    const slips = biggestSlipPerOwner([car("a", "u1", 2.8, 2.45), car("b", "u1", 1.5, 1), car("c", "u2", 1, 0.7)]);
    expect(slips.get("u1")?.vehicleId).toBe("b");
    expect(slips.get("u1")?.slip).toBe(0.5);
    expect(slips.get("u2")?.slip).toBe(0.3);
  });
  it("ignores drops too small to matter", () => {
    expect(biggestSlipPerOwner([car("a", "u1", 1, 0.8)]).size).toBe(0);
  });
  it("ignores cars that held or gained", () => {
    expect(biggestSlipPerOwner([car("a", "u1", 1, 1), car("b", "u2", 1, 2)]).size).toBe(0);
  });
});

describe("slipPushBody", () => {
  it("says how far and what to do", () => {
    expect(slipPushBody("Mustang", 0.06, 92.71)).toBe(
      "Your Mustang dropped 0.06 this week, now 92.71. Win a Build Battle or post it for ratings to climb back.",
    );
  });
});

describe("isScoreChangeWorthShowing", () => {
  it("hides the daily fade's tiny drops", () => {
    expect(isScoreChangeWorthShowing(88.5, 88.47)).toBe(false);
    expect(isScoreChangeWorthShowing(88.5, 88.26)).toBe(false);
  });
  it("shows real drops and any rise", () => {
    expect(isScoreChangeWorthShowing(88.5, 88.25)).toBe(true);
    expect(isScoreChangeWorthShowing(88.5, 88.51)).toBe(true);
  });
  it("shows nothing with no earlier look or no score, or no change", () => {
    expect(isScoreChangeWorthShowing(null, 88)).toBe(false);
    expect(isScoreChangeWorthShowing(88, null)).toBe(false);
    expect(isScoreChangeWorthShowing(88, 88)).toBe(false);
  });
});
