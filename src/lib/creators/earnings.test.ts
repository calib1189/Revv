import { describe, expect, it } from "vitest";
import { addMonths, afterStoreFee, computeCreatorEarnings, type CreatorDeal } from "@/lib/creators/earnings";

const deal: CreatorDeal = {
  referralShareBps: 1500,
  referralMonths: 12,
  startedAt: "2026-12-09T00:00:00.000Z",
};

describe("addMonths", () => {
  it("adds calendar months", () => {
    expect(addMonths("2026-12-10T12:00:00.000Z", 12)).toBe("2027-12-10T12:00:00.000Z");
  });

  it("clamps to the end of a shorter month", () => {
    expect(addMonths("2027-01-31T00:00:00.000Z", 1)).toBe("2027-02-28T00:00:00.000Z");
  });
});

describe("afterStoreFee", () => {
  it("takes the store's 15% off Apple and Google purchases", () => {
    expect(afterStoreFee(999, "apple")).toBe(849); // 85% of 999 is 849.15, rounded down
    expect(afterStoreFee(1000, "google")).toBe(850);
  });

  it("leaves web (Stripe) and other purchases whole", () => {
    expect(afterStoreFee(999, "stripe")).toBe(999);
    expect(afterStoreFee(999, undefined)).toBe(999);
  });
});

describe("computeCreatorEarnings", () => {
  it("pays the share after Apple's and Google's cut", () => {
    const result = computeCreatorEarnings({
      deal,
      referrals: [{ inviteeId: "a", joinedAt: "2026-12-10T00:00:00.000Z" }],
      purchases: [
        { buyerId: "a", amountCents: 1000, createdAt: "2026-12-11T00:00:00.000Z", store: "apple" },
        { buyerId: "a", amountCents: 1000, createdAt: "2026-12-12T00:00:00.000Z", store: "google" },
        { buyerId: "a", amountCents: 1000, createdAt: "2026-12-13T00:00:00.000Z", store: "stripe" },
      ],
      ledger: [],
    });
    // 850 + 850 + 1000 after store fees; 15% of 2700.
    expect(result.revenueCents).toBe(2700);
    expect(result.referralEarnedCents).toBe(405);
  });

  it("pays the share of what referred people spend inside the window", () => {
    const result = computeCreatorEarnings({
      deal,
      referrals: [{ inviteeId: "a", joinedAt: "2026-12-10T00:00:00.000Z" }],
      purchases: [
        { buyerId: "a", amountCents: 999, createdAt: "2026-12-11T00:00:00.000Z" },
        { buyerId: "a", amountCents: 2999, createdAt: "2027-06-01T00:00:00.000Z" },
      ],
      ledger: [],
    });
    expect(result.revenueCents).toBe(3998);
    // 15% of 39.98 = 5.997, rounded down to whole cents.
    expect(result.referralEarnedCents).toBe(599);
    expect(result.balanceCents).toBe(599);
  });

  it("ignores purchases after the window, before the deal, by strangers, and refunded ones", () => {
    const result = computeCreatorEarnings({
      deal,
      referrals: [
        { inviteeId: "a", joinedAt: "2026-12-10T00:00:00.000Z" },
        // Joined before the deal started: only purchases from the start count.
        { inviteeId: "b", joinedAt: "2026-11-01T00:00:00.000Z" },
      ],
      purchases: [
        { buyerId: "a", amountCents: 1000, createdAt: "2027-12-10T00:00:00.000Z" }, // exactly 12 months on
        { buyerId: "a", amountCents: 1000, createdAt: "2026-12-12T00:00:00.000Z", refunded: true },
        { buyerId: "b", amountCents: 1000, createdAt: "2026-11-20T00:00:00.000Z" }, // before the deal
        { buyerId: "b", amountCents: 500, createdAt: "2026-12-20T00:00:00.000Z" },
        { buyerId: "c", amountCents: 9999, createdAt: "2026-12-20T00:00:00.000Z" }, // not referred
      ],
      ledger: [],
    });
    expect(result.revenueCents).toBe(500);
    expect(result.referralEarnedCents).toBe(75);
  });

  it("adds credits and subtracts payouts", () => {
    const result = computeCreatorEarnings({
      deal,
      referrals: [{ inviteeId: "a", joinedAt: "2026-12-10T00:00:00.000Z" }],
      purchases: [{ buyerId: "a", amountCents: 10000, createdAt: "2026-12-11T00:00:00.000Z" }],
      ledger: [
        { kind: "credit", amountCents: 400 },
        { kind: "payout", amountCents: 1500 },
      ],
    });
    expect(result.referralEarnedCents).toBe(1500);
    expect(result.creditsCents).toBe(400);
    expect(result.paidCents).toBe(1500);
    expect(result.balanceCents).toBe(400);
  });

  it("counts referred people and their spend one by one", () => {
    const result = computeCreatorEarnings({
      deal,
      referrals: [
        { inviteeId: "a", joinedAt: "2026-12-10T00:00:00.000Z" },
        { inviteeId: "b", joinedAt: "2026-12-11T00:00:00.000Z" },
      ],
      purchases: [{ buyerId: "b", amountCents: 499, createdAt: "2026-12-12T00:00:00.000Z" }],
      ledger: [],
    });
    expect(result.referredCount).toBe(2);
    expect(result.payingCount).toBe(1);
    expect(result.perPerson.get("b")).toBe(499);
    expect(result.perPerson.get("a")).toBe(0);
  });
});
