import type { BuildRating, RatingPhoto, RatingProvider } from "./rating-provider";
import { BUILD_STYLES, isBuildStyle } from "@/lib/rating/blend-score";
import { combineRatingRuns, type RatingRun } from "@/lib/rating/consensus";
import { parseGeminiAnswer, postGemini } from "./gemini-request";
import { ratingPrompt } from "@/lib/rating/prompt";
import type { VehicleKind } from "@/lib/vehicles/category";

const MODEL = "gemini-3.5-flash-lite";
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
// Several photos in one call take longer than a single-image check.
const ATTEMPT_TIMEOUT_MS = 20_000;
/** Passes per rating: two, averaged (the middle of two), at twice one
 * call's cost. The model stays at its default temperature: Google
 * advises against lowering it for Gemini 3 models, which can loop or
 * reason worse when it's turned down. */
const RATING_PASSES = 2;

interface GeminiRatingResponse {
  score: number;
  strengths: string;
  limitingFactors: string;
  appearance: number;
  performance: number;
  wheelsFitment: number;
  interior: number;
  modifications: number;
  /** The kind of build it was judged as (see prompt.ts). */
  buildStyle: string;
}

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)) * 100) / 100;
}

/**
 * Real build rating via the Gemini API. Vision input is free-tier
 * eligible. Server only: never import this from client code.
 */
export class GeminiRatingProvider implements RatingProvider {
  constructor(
    private apiKey: string,
    /** Independent passes per rating (rating/consensus.ts). */
    private passes = RATING_PASSES,
  ) {}

  async rateBuild(photos: RatingPhoto[], buildSummary: string, kind: VehicleKind = "car"): Promise<BuildRating> {
    const imageParts = photos.map((photo) => ({
      inlineData: {
        mimeType: photo.mimeType,
        data: Buffer.from(photo.bytes).toString("base64"),
      },
    }));

    const body = JSON.stringify({
      contents: [
        {
          parts: [
            { text: `${ratingPrompt(kind)}\n\nBUILD DETAILS:\n${buildSummary}` },
            ...imageParts,
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            score: { type: "NUMBER" },
            strengths: { type: "STRING" },
            limitingFactors: { type: "STRING" },
            appearance: { type: "NUMBER" },
            performance: { type: "NUMBER" },
            wheelsFitment: { type: "NUMBER" },
            interior: { type: "NUMBER" },
            modifications: { type: "NUMBER" },
            buildStyle: { type: "STRING", enum: [...BUILD_STYLES] },
          },
          required: [
            "score",
            "strengths",
            "limitingFactors",
            "appearance",
            "performance",
            "wheelsFitment",
            "interior",
            "modifications",
            "buildStyle",
          ],
        },
      },
    });

    // Several independent passes at once, so the wait is one pass long;
    // the rating is the middle of them (rating/consensus.ts). A pass
    // that fails is left out as long as one came back.
    const settled = await Promise.allSettled(Array.from({ length: this.passes }, () => this.pass(body)));
    const runs = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    if (runs.length === 0) throw (settled[0] as PromiseRejectedResult).reason;
    return combineRatingRuns(runs);
  }

  private async pass(body: string): Promise<RatingRun> {
    // Retried on a rate limit, brief outage or dropped connection: a
    // single failed call used to surface as an error the owner had to
    // retry by hand.
    const json = await postGemini(`${ENDPOINT}?key=${this.apiKey}`, body, {
      label: "rating",
      timeoutMs: ATTEMPT_TIMEOUT_MS,
    });
    const parsed = parseGeminiAnswer<GeminiRatingResponse>(json, "rating");
    return {
      // Blended with the five categories once combined, rather than
      // taken as-is: the model's own number clusters on a few values
      // (blend-score.ts).
      holistic: clampScore(parsed.score),
      subscores: {
        appearance: clampScore(parsed.appearance),
        performance: clampScore(parsed.performance),
        wheelsFitment: clampScore(parsed.wheelsFitment),
        interior: clampScore(parsed.interior),
        modifications: clampScore(parsed.modifications),
      },
      style: isBuildStyle(parsed.buildStyle) ? parsed.buildStyle : "general",
      strengths: parsed.strengths,
      limitingFactors: parsed.limitingFactors,
    };
  }
}
