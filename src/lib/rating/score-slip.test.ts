import { describe, expect, it } from "vitest";
import { biggestSlipPerOwner, slipPushBody } from "@/lib/rating/score-slip";

const car = (vehicleId: string, ownerId: string, bonusThen: number, bonusNow: number) => ({
  vehicleId,
  ownerId,
  bonusThen,
  bonusNow,
  scoreNow: 90 + bonusNow,
});

describe("biggestSlipPerOwner", () => {
  it("picks each owner's car that slipped the most", () => {
    const slips = biggestSlipPerOwner([car("a", "u1", 2.8, 2.5), car("b", "u1", 1.5, 1.0), car("c", "u2", 1, 0.7)]);
    expect(slips.get("u1")?.vehicleId).toBe("b");
    expect(slips.get("u1")?.slip).toBe(0.5);
    expect(slips.get("u2")?.slip).toBe(0.3);
  });
  it("ignores small slides and cars that gained", () => {
    expect(biggestSlipPerOwner([car("a", "u1", 1, 0.9), car("b", "u2", 1, 2)]).size).toBe(0);
  });
});

describe("slipPushBody", () => {
  it("says how far and what to do", () => {
    expect(slipPushBody("Mustang", 0.31, 92.7)).toBe(
      "Your Mustang slipped 0.31 this week, down to 92.70. Win a Build Battle or post it for ratings to climb back.",
    );
  });
});
