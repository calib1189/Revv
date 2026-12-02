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
  it("picks each owner's car that dropped the most", () => {
    const slips = biggestSlipPerOwner([car("a", "u1", 2.8, 2.75), car("b", "u1", 1.5, 1.4), car("c", "u2", 1, 0.97)]);
    expect(slips.get("u1")?.vehicleId).toBe("b");
    expect(slips.get("u1")?.slip).toBe(0.1);
    expect(slips.get("u2")?.slip).toBe(0.03);
  });
  it("ignores cars that held or gained", () => {
    expect(biggestSlipPerOwner([car("a", "u1", 1, 1), car("b", "u2", 1, 2)]).size).toBe(0);
  });
});

describe("slipPushBody", () => {
  it("says how far and what to do", () => {
    expect(slipPushBody("Mustang", 0.06, 92.71)).toBe(
      "Your Mustang dropped 0.06 today, now 92.71. Win a Build Battle or post it for ratings to climb back.",
    );
  });
});
