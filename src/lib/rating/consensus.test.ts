import { describe, expect, it } from "vitest";
import { combineRatingRuns, type RatingRun } from "@/lib/rating/consensus";
import { blendRatingScore, RATING_VERSION } from "@/lib/rating/blend-score";

const run = (holistic: number, over: Partial<RatingRun> = {}): RatingRun => ({
  holistic,
  subscores: { appearance: holistic, performance: holistic, wheelsFitment: holistic, interior: holistic, modifications: holistic },
  style: "general",
  strengths: `strengths ${holistic}`,
  limitingFactors: `limits ${holistic}`,
  ...over,
});

describe("combineRatingRuns", () => {
  it("keeps the middle of three, so one lucky or unlucky roll can't decide a score", () => {
    const r = combineRatingRuns([run(80), run(92), run(84)]);
    expect(r.score).toBe(84);
    expect(r.subscores.holistic).toBe(84);
    // The text comes from the run the score came from.
    expect(r.strengths).toBe("strengths 84");
  });

  it("takes each number's middle on its own", () => {
    const a = run(85, { subscores: { appearance: 90, performance: 60, wheelsFitment: 88, interior: 70, modifications: 80 } });
    const b = run(86, { subscores: { appearance: 84, performance: 72, wheelsFitment: 95, interior: 75, modifications: 82 } });
    const c = run(84, { subscores: { appearance: 88, performance: 66, wheelsFitment: 91, interior: 50, modifications: 86 } });
    const r = combineRatingRuns([a, b, c]);
    const middle = { appearance: 88, performance: 66, wheelsFitment: 91, interior: 70, modifications: 82 };
    expect(r.subscores).toMatchObject(middle);
    expect(r.score).toBe(blendRatingScore(85, middle));
  });

  it("goes with the style most runs agree on, and blends with it", () => {
    const stock = { appearance: 94, performance: 85, wheelsFitment: 88, interior: 75, modifications: 60 };
    const r = combineRatingRuns([
      run(84, { style: "exotic", subscores: stock }),
      run(83, { style: "general", subscores: stock }),
      run(85, { style: "exotic", subscores: stock }),
    ]);
    expect(r.subscores.style).toBe("exotic");
    expect(r.score).toBe(blendRatingScore(84, stock, { style: "exotic" }));
    // Its words come from a run that judged it the same way.
    expect(["strengths 84", "strengths 85"]).toContain(r.strengths);
  });

  it("with no agreement on style, claims none of them", () => {
    const r = combineRatingRuns([run(80, { style: "looks" }), run(84, { style: "speed" }), run(90, { style: "offroad" })]);
    expect(r.subscores.style).toBeUndefined();
    expect(r.strengths).toBe("strengths 84");
  });

  it("with two passes that disagree on style, splits the difference instead of picking one", () => {
    const stock = { appearance: 94, performance: 85, wheelsFitment: 88, interior: 75, modifications: 60 };
    const r = combineRatingRuns([run(84, { style: "exotic", subscores: stock }), run(84, { style: "general", subscores: stock })]);
    const mean = (blendRatingScore(84, stock, { style: "exotic" }) + blendRatingScore(84, stock)) / 2;
    expect(r.score).toBe(Math.round(mean * 100) / 100);
    expect(r.subscores.style).toBeUndefined();
  });

  it("averages two when only two runs came back, and passes one through", () => {
    expect(combineRatingRuns([run(80), run(90)]).score).toBe(85);
    expect(combineRatingRuns([run(77.31)]).score).toBe(77.31);
  });

  it("records what the score was worked out from", () => {
    const r = combineRatingRuns([run(80), run(82), run(81)]);
    expect(r.subscores).toMatchObject({ holistic: 81, style: "general", version: RATING_VERSION, runs: 3 });
    expect(r.isMock).toBe(false);
  });

  it("refuses an empty list rather than inventing a score", () => {
    expect(() => combineRatingRuns([])).toThrow();
  });
});
