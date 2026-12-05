import type { VehicleKind } from "@/lib/vehicles/category";
import type { BuildStyle } from "@/lib/rating/blend-score";

export interface BuildRatingSubscores {
  /** All 0-100. Each is the AI's independent read of that one facet.
   * They also refine the headline `score`: see lib/rating/blend-score.ts. */
  appearance: number;
  performance: number;
  wheelsFitment: number;
  interior: number;
  modifications: number;
}

export interface BuildRating {
  /** 0-100, two decimal places: the model's holistic score blended with
   * its subscores (blendRatingScore). */
  score: number;
  /** What earned the score — specific things observed, 1-2 sentences. */
  strengths: string;
  /** What's specifically holding it back from a higher score, 1-2 sentences. */
  limitingFactors: string;
  subscores: BuildRatingSubscores & RatingBasis;
  isMock: boolean;
}

/** Saved with the five facets (in the same JSON) on ratings since
 * Dec 2026: what the score was worked out from beyond them, so it can be
 * worked out again if the weights change. Older ratings don't have it. */
export interface RatingBasis {
  /** The kind of build it was judged as. */
  style?: BuildStyle;
  /** The model's own overall score, before blending. */
  holistic?: number;
  /** The rating rules it was given under (RATING_VERSION). */
  version?: string;
  /** How many passes of the model it's the middle of (rating/consensus). */
  runs?: number;
}

export interface RatingPhoto {
  bytes: ArrayBuffer;
  mimeType: string;
}

export interface RatingProvider {
  /** `buildSummary` is a plain-text description of the vehicle and its
   * modifications assembled by the caller — the provider never reaches
   * into the database itself. `kind` sets how it's judged: a bike's
   * `interior` is its cockpit, a truck's lift and tires are mods. */
  rateBuild(photos: RatingPhoto[], buildSummary: string, kind?: VehicleKind): Promise<BuildRating>;
}
