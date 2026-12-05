import type { BuildRating, BuildRatingSubscores } from "@/lib/providers/rating-provider";
import { blendRatingScore, RATING_VERSION, type BuildStyle } from "@/lib/rating/blend-score";

/** One pass of the model over a build, before blending. */
export interface RatingRun {
  /** The model's own overall score. */
  holistic: number;
  subscores: BuildRatingSubscores;
  style: BuildStyle;
  strengths: string;
  limitingFactors: string;
}

const KEYS: (keyof BuildRatingSubscores)[] = ["appearance", "performance", "wheelsFitment", "interior", "modifications"];

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const m = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return Math.round(m * 100) / 100;
}

/**
 * Several independent passes over the same build, made into one rating.
 * A single pass can land a point or two either side of where the build
 * really sits (re-rates of unchanged builds swung 0.9 on average, 2.5+
 * one time in ten, Dec 2026), so each number is the middle of the
 * passes (with two, their average): one lucky or unlucky roll can't
 * decide anyone's score. The style is the one most passes agree on
 * (with no majority, the score splits the difference), and
 * the written strengths and limits come from the pass closest to the
 * result, among those that judged the build that way.
 */
export function combineRatingRuns(runs: RatingRun[]): BuildRating {
  if (runs.length === 0) throw new Error("No rating passes to combine.");

  const holistic = median(runs.map((r) => r.holistic));
  const subscores = Object.fromEntries(KEYS.map((k) => [k, median(runs.map((r) => r.subscores[k]))])) as unknown as BuildRatingSubscores;

  const counts = new Map<BuildStyle, number>();
  for (const r of runs) counts.set(r.style, (counts.get(r.style) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const leaders = [...counts].filter(([, n]) => n === top).map(([s]) => s);
  const closest = (pool: RatingRun[]) =>
    pool.reduce((best, r) => (Math.abs(r.holistic - holistic) < Math.abs(best.holistic - holistic) ? r : best));
  // No majority (two passes, two styles): neither is taken over the
  // other. The score is the average of what each would give, and no
  // single style is claimed for it.
  const style = leaders.length === 1 ? leaders[0] : undefined;
  const score = style
    ? blendRatingScore(holistic, subscores, { style })
    : Math.round((leaders.reduce((sum, s) => sum + blendRatingScore(holistic, subscores, { style: s }), 0) / leaders.length) * 100) / 100;
  const voice = closest(style ? runs.filter((r) => r.style === style) : runs);

  return {
    score,
    strengths: voice.strengths,
    limitingFactors: voice.limitingFactors,
    subscores: { ...subscores, ...(style ? { style } : {}), holistic, version: RATING_VERSION, runs: runs.length },
    isMock: false,
  };
}
