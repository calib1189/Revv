import { describe, expect, it } from "vitest";
import { bonusForPoints, bonusPoints, fadeWeight, starPoints, totalScore, BATTLE_WIN_POINTS } from "@/lib/rating/score-bonus";

const NOW = new Date("2026-12-01T18:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 24 * 60 * 60 * 1000);

describe("starPoints", () => {
  it("rewards good ratings and never punishes bad ones", () => {
    expect(starPoints(5)).toBe(1);
    expect(starPoints(4)).toBe(0.6);
    expect(starPoints(3)).toBe(0.25);
    expect(starPoints(2)).toBe(0);
    expect(starPoints(1)).toBe(0);
  });
});

describe("fadeWeight", () => {
  it("halves every 30 days", () => {
    expect(fadeWeight(NOW, NOW)).toBe(1);
    expect(fadeWeight(daysAgo(30), NOW)).toBeCloseTo(0.5);
    expect(fadeWeight(daysAgo(60), NOW)).toBeCloseTo(0.25);
  });
  it("never counts a future event at more than full weight", () => {
    expect(fadeWeight(new Date(NOW.getTime() + 60_000), NOW)).toBe(1);
  });
});

describe("bonusPoints", () => {
  it("adds faded ratings and battle wins", () => {
    const points = bonusPoints(
      { ratings: [{ stars: 5, at: NOW }, { stars: 4, at: daysAgo(30) }, { stars: 1, at: NOW }], battleWins: [{ at: daysAgo(30) }] },
      NOW,
    );
    expect(points).toBeCloseTo(1 + 0.3 + 0 + BATTLE_WIN_POINTS / 2);
  });
  it("ignores events that haven't happened yet (yesterday's board)", () => {
    expect(bonusPoints({ ratings: [{ stars: 5, at: NOW }], battleWins: [] }, daysAgo(1))).toBe(0);
  });
});

describe("bonusForPoints", () => {
  it("is zero with nothing earned", () => {
    expect(bonusForPoints(0)).toBe(0);
    expect(bonusForPoints(-1)).toBe(0);
  });
  it("gives a visible bump for a single rating or a win", () => {
    expect(bonusForPoints(1)).toBe(0.81);
    expect(bonusForPoints(BATTLE_WIN_POINTS)).toBe(1.83);
  });
  it("keeps rising with no wall, each gain a little smaller", () => {
    const steps = [1, 2, 3, 10, 20, 60, 200].map(bonusForPoints);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
    expect(bonusForPoints(2) - bonusForPoints(1)).toBeLessThan(bonusForPoints(1));
    expect(bonusForPoints(200)).toBeGreaterThan(9);
  });
});

describe("totalScore", () => {
  it("adds the bonus to the AI score, to two places", () => {
    expect(totalScore(88.1, 1.83)).toBe(89.93);
  });
  it("stops at 100", () => {
    expect(totalScore(98.5, 4)).toBe(100);
  });
  it("leaves an unrated car unrated", () => {
    expect(totalScore(null, 3)).toBeNull();
  });
});
