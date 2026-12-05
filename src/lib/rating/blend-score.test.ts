import { describe, expect, it } from "vitest";
import { blendRatingScore } from "@/lib/rating/blend-score";
import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";

const all = (n: number): BuildRatingSubscores => ({
  appearance: n,
  performance: n,
  wheelsFitment: n,
  interior: n,
  modifications: n,
});

describe("blendRatingScore", () => {
  it("leaves a score alone when every category agrees with it", () => {
    expect(blendRatingScore(92.25, all(92.25))).toBe(92.25);
    expect(blendRatingScore(100, all(100))).toBe(100);
    expect(blendRatingScore(0, all(0))).toBe(0);
  });

  it("weights the holistic score 65% and the categories 35%", () => {
    // categories: 90*.25 + 85*.2 + 93*.2 + 80*.1 + 95*.25 = 89.85
    // 92.25*.65 + 89.85*.35 = 91.41
    expect(
      blendRatingScore(92.25, {
        appearance: 90,
        performance: 85,
        wheelsFitment: 93,
        interior: 80,
        modifications: 95,
      }),
    ).toBe(91.41);
  });

  it("separates builds the model gave the same headline score", () => {
    const a = blendRatingScore(92.25, { ...all(92), interior: 60 });
    const b = blendRatingScore(92.25, { ...all(92), wheelsFitment: 97 });
    expect(a).not.toBe(b);
    expect(a).not.toBe(92.25);
    expect(b).not.toBe(92.25);
  });

  it("doesn't land on quarter points just because the inputs do", () => {
    const scores = [
      blendRatingScore(92.25, { appearance: 94, performance: 88, wheelsFitment: 91, interior: 70, modifications: 96 }),
      blendRatingScore(87.5, { appearance: 89, performance: 82, wheelsFitment: 86, interior: 75, modifications: 90 }),
      blendRatingScore(95.75, { appearance: 97, performance: 93, wheelsFitment: 96, interior: 85, modifications: 98 }),
    ];
    for (const s of scores) expect(Math.round(s * 100) % 25).not.toBe(0);
  });

  it("keeps out-of-range inputs inside 0-100 with two decimals", () => {
    expect(blendRatingScore(140, all(120))).toBe(100);
    expect(blendRatingScore(-5, all(-10))).toBe(0);
    const s = blendRatingScore(81.123, all(77.777));
    expect(Math.round(s * 100) / 100).toBe(s);
  });

  // Great looks and wheels, stock engine, few mods: the build each
  // style's perk is tested on.
  const stance = { appearance: 88.5, performance: 45, wheelsFitment: 94, interior: 60, modifications: 85 };

  it("counts performance at half weight for a looks build", () => {
    // performance at half weight: (88.5*.25 + 45*.1 + 94*.2 + 60*.1 + 85*.25) / .9 = 80.75
    // 85*.65 + 80.75*.35 = 83.51
    expect(blendRatingScore(85, stance, { style: "looks" })).toBe(83.51);
    // Still counts: a weak engine costs a show car something, just less
    // than it costs any other build (82.26), and more than leaving it
    // out would (85.08).
    expect(blendRatingScore(85, stance)).toBe(82.26);
    expect(blendRatingScore(85, stance, { style: "general" })).toBe(82.26);
  });

  it("gives every style its own perk, never just one", () => {
    // A drag car: real power, rough paint.
    const drag = { appearance: 55, performance: 94, wheelsFitment: 80, interior: 60, modifications: 88 };
    expect(blendRatingScore(85, drag, { style: "speed" })).toBeGreaterThan(blendRatingScore(85, drag));
    // A trail-worn rig: appearance matters less off-road too.
    expect(blendRatingScore(85, drag, { style: "offroad" })).toBe(blendRatingScore(85, drag, { style: "speed" }));
    // A stock supercar: stunning, barely modified.
    const exotic = { appearance: 94.5, performance: 85, wheelsFitment: 88.2, interior: 75, modifications: 60 };
    expect(blendRatingScore(84, exotic, { style: "exotic" })).toBeGreaterThan(blendRatingScore(84, exotic));
    expect(blendRatingScore(84, exotic, { style: "classic" })).toBe(blendRatingScore(84, exotic, { style: "exotic" }));
    // Each perk is about its own facet only: a drag car gets nothing
    // for being called a looks build, whose facet isn't its weak spot.
    expect(blendRatingScore(85, drag, { style: "looks" })).toBe(blendRatingScore(85, drag));
  });

  it("only ever softens a weak spot: strength there counts in full", () => {
    // Real engine work on a show car still earns full credit.
    const strong = { ...stance, performance: 99 };
    expect(blendRatingScore(85, strong, { style: "looks" })).toBe(blendRatingScore(85, strong));
    expect(blendRatingScore(85, strong)).toBeGreaterThan(83.51);
    // A heavily modified exotic isn't held back by its perk either.
    const built = { appearance: 90, performance: 90, wheelsFitment: 90, interior: 90, modifications: 99 };
    expect(blendRatingScore(90, built, { style: "exotic" })).toBe(blendRatingScore(90, built));
  });

  it("is deterministic", () => {
    const subs = { appearance: 91, performance: 84, wheelsFitment: 88, interior: 62, modifications: 93 };
    expect(blendRatingScore(90, subs)).toBe(blendRatingScore(90, subs));
  });
});
