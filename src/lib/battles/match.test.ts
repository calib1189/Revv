import { describe, expect, it } from "vitest";
import { hasTimeForBattle, pickMatchup, pickMatchups, type BattleCandidate } from "./match";

const car = (vehicleId: string, over: Partial<BattleCandidate> = {}): BattleCandidate => ({
  vehicleId,
  ownerId: `owner-${vehicleId}`,
  score: 80,
  category: "cars",
  lastBattledOn: null,
  ...over,
});

describe("pickMatchup", () => {
  it("needs two cars from two different owners", () => {
    expect(pickMatchup([], "2026-11-24")).toBeNull();
    expect(pickMatchup([car("a")], "2026-11-24")).toBeNull();
    expect(pickMatchup([car("a", { ownerId: "x" }), car("b", { ownerId: "x" })], "2026-11-24")).toBeNull();
  });

  it("leads with the car that has waited longest, and gives it the closest score", () => {
    const m = pickMatchup(
      [
        car("old", { lastBattledOn: "2026-10-01", score: 90 }),
        car("fresh", { lastBattledOn: null, score: 70 }),
        car("near", { lastBattledOn: "2026-09-01", score: 72 }),
        car("far", { lastBattledOn: "2026-09-01", score: 95 }),
      ],
      "2026-11-24",
    );
    expect([m!.a.vehicleId, m!.b.vehicleId]).toEqual(["fresh", "near"]);
  });

  it("prefers the same category over a closer score", () => {
    const m = pickMatchup(
      [
        car("truck", { category: "trucks", score: 80, lastBattledOn: "2026-01-01" }),
        car("car", { category: "cars", score: 80.5, lastBattledOn: "2026-11-20" }),
        car("truck2", { category: "trucks", score: 70, lastBattledOn: "2026-11-20" }),
      ],
      "2026-11-24",
    );
    expect([m!.a.vehicleId, m!.b.vehicleId]).toEqual(["truck", "truck2"]);
  });

  it("rests a car for two weeks after it battles, unless there's no one else", () => {
    const rested = pickMatchup(
      [car("a", { lastBattledOn: "2026-11-20" }), car("b"), car("c")],
      "2026-11-24",
    );
    expect([rested!.a.vehicleId, rested!.b.vehicleId].sort()).toEqual(["b", "c"]);

    const fallback = pickMatchup([car("a", { lastBattledOn: "2026-11-20" }), car("b")], "2026-11-24");
    expect([fallback!.a.vehicleId, fallback!.b.vehicleId].sort()).toEqual(["a", "b"]);
  });

  it("is the same matchup every time for the same day", () => {
    const cars = Array.from({ length: 12 }, (_, i) => car(`v${i}`, { score: 60 + i * 2 }));
    expect(pickMatchup(cars, "2026-11-24")).toEqual(pickMatchup(cars, "2026-11-24"));
  });

  it("puts a paid car in front, even one resting, against its closest rival", () => {
    const m = pickMatchup(
      [
        car("paid", { score: 80, lastBattledOn: "2026-11-22" }),
        car("waited", { score: 60 }),
        car("close", { score: 81, lastBattledOn: "2026-09-01" }),
      ],
      "2026-11-24",
      "paid",
    );
    expect([m!.a.vehicleId, m!.b.vehicleId]).toEqual(["paid", "close"]);
  });

  it("ignores a paid car that isn't in the pool", () => {
    const m = pickMatchup([car("a"), car("b")], "2026-11-24", "gone");
    expect(m).not.toBeNull();
  });
});

describe("hasTimeForBattle", () => {
  const endsAt = new Date("2026-11-24T06:00:00Z");
  it("waits for tomorrow when fewer than 12 hours are left", () => {
    expect(hasTimeForBattle(endsAt, new Date("2026-11-24T05:00:00Z"))).toBe(false);
    expect(hasTimeForBattle(endsAt, new Date("2026-11-23T18:00:01Z"))).toBe(false);
    expect(hasTimeForBattle(endsAt, new Date("2026-11-23T18:00:00Z"))).toBe(true);
    expect(hasTimeForBattle(endsAt, new Date("2026-11-23T06:00:00Z"))).toBe(true);
  });
});

describe("pickMatchups", () => {
  const day = "2026-12-03";

  it("makes up to three battles with no car or owner twice", () => {
    const cars = Array.from({ length: 10 }, (_, i) => car(`c${i}`, { score: 70 + i }));
    cars.push(car("twin", { ownerId: "owner-c0", score: 70.1 }));
    const pairs = pickMatchups(cars, day, 3);
    expect(pairs).toHaveLength(3);
    const ids = pairs.flatMap((p) => [p.a.vehicleId, p.b.vehicleId]);
    const owners = pairs.flatMap((p) => [p.a.ownerId, p.b.ownerId]);
    expect(new Set(ids).size).toBe(6);
    expect(new Set(owners).size).toBe(6);
  });

  it("makes fewer when there aren't enough cars", () => {
    expect(pickMatchups([car("a"), car("b"), car("c")], day, 3)).toHaveLength(1);
    expect(pickMatchups([car("a")], day, 3)).toEqual([]);
    expect(pickMatchups([car("a"), car("b")], day, 0)).toEqual([]);
  });

  it("leaves out cars and owners already in the day's earlier battles", () => {
    const pairs = pickMatchups([car("a"), car("b"), car("c"), car("d"), car("e", { ownerId: "x" })], day, 3, {
      taken: { vehicleIds: ["a"], ownerIds: ["owner-a", "x"] },
    });
    const ids = pairs.flatMap((p) => [p.a.vehicleId, p.b.vehicleId]);
    expect(ids).not.toContain("a");
    expect(ids).not.toContain("e");
    expect(pairs).toHaveLength(1);
  });

  it("gives each paid spot its own battle, first paid first", () => {
    const cars = [
      car("p1", { lastBattledOn: "2026-12-01" }),
      car("p2", { lastBattledOn: "2026-12-02" }),
      car("p3", { lastBattledOn: "2026-12-02" }),
      car("p4", { lastBattledOn: "2026-12-02" }),
      ...Array.from({ length: 6 }, (_, i) => car(`n${i}`)),
    ];
    const pairs = pickMatchups(cars, day, 3, { paidLeadIds: ["p2", "gone", "p1", "p3", "p4"] });
    expect(pairs.map((p) => p.a.vehicleId)).toEqual(["p2", "p1", "p3"]);
  });
});
