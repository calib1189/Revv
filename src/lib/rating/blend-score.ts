import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";

/**
 * The headline build score, from all six of the model's numbers.
 *
 * A model asked for "a score with two decimals" picks a handful of
 * familiar values (92.25, 87.50, 95.75), so builds piled up on the same
 * few scores and tied on the leaderboard. The model's five category
 * scores are separate, honest judgments of the same build, so blending
 * them into its headline number gives every build a score that reflects
 * all of them. That lands anywhere on the hundredths, and the same
 * inputs always give the same result. No randomness is added.
 *
 * The holistic score still carries most of the weight: it's the model's
 * overall call, and the categories refine it rather than replace it.
 */

const HOLISTIC_WEIGHT = 0.65;

// What matters most to how a build is judged on SORZA. Interior is low
// because it's often barely visible in photos and scored as neutral.
const CATEGORY_WEIGHTS: Record<keyof BuildRatingSubscores, number> = {
  appearance: 0.25,
  modifications: 0.25,
  wheelsFitment: 0.2,
  performance: 0.2,
  interior: 0.1,
};

/** Which rating rules a score was given under: the prompt, the weights
 * and the per-style facets. Saved with every rating so scores from
 * different rules are never mixed up; prompt.test.ts fails until this
 * is changed whenever the prompt is. */
export const RATING_VERSION = "2026-12-05";

/** The kind of build the model judged it as (prompt.ts). */
export const BUILD_STYLES = ["looks", "speed", "offroad", "exotic", "classic", "general"] as const;
export type BuildStyle = (typeof BUILD_STYLES)[number];

export function isBuildStyle(value: unknown): value is BuildStyle {
  return typeof value === "string" && (BUILD_STYLES as readonly string[]).includes(value);
}

/** The one facet that matters less to each kind of build: a show car's
 * engine, a drag car's or trail rig's paint, a stock supercar's or an
 * original classic's lack of mods. Every style but a plain daily gets
 * one, so no kind of build is the only one with a perk. */
export const LESSER_FACET: Record<BuildStyle, keyof BuildRatingSubscores | null> = {
  looks: "performance",
  speed: "appearance",
  offroad: "appearance",
  exotic: "modifications",
  classic: "modifications",
  general: null,
};

/** How much of its weight that facet keeps when it's the weak spot. */
const LESSER_FACET_SHARE = 0.5;

function clamp(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function categoryAverage(
  subscores: BuildRatingSubscores,
  keys: (keyof BuildRatingSubscores)[],
  overrides: Partial<Record<keyof BuildRatingSubscores, number>> = {},
): number {
  const weightOf = (key: keyof BuildRatingSubscores) => overrides[key] ?? CATEGORY_WEIGHTS[key];
  const weight = keys.reduce((sum, key) => sum + weightOf(key), 0);
  return keys.reduce((sum, key) => sum + clamp(subscores[key]) * weightOf(key), 0) / weight;
}

export function blendRatingScore(
  holistic: number,
  subscores: BuildRatingSubscores,
  /** The build's style. Its lesser facet (LESSER_FACET), when it's the
   * weak spot, counts at half weight: it still costs something, just
   * less. Strength there counts in full. */
  { style = "general" }: { style?: BuildStyle } = {},
): number {
  const all = Object.keys(CATEGORY_WEIGHTS) as (keyof BuildRatingSubscores)[];
  let categories = categoryAverage(subscores, all);
  const lesser = LESSER_FACET[style];
  if (lesser) {
    categories = Math.max(categories, categoryAverage(subscores, all, { [lesser]: CATEGORY_WEIGHTS[lesser] * LESSER_FACET_SHARE }));
  }
  const blended = clamp(holistic) * HOLISTIC_WEIGHT + categories * (1 - HOLISTIC_WEIGHT);
  return Math.round(clamp(blended) * 100) / 100;
}
