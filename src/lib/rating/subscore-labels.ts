import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";
import type { VehicleKind } from "@/lib/vehicles/category";
import type { BuildStyle } from "@/lib/rating/blend-score";

/** The five rating categories, in display order. */
export const SUBSCORE_ORDER: (keyof BuildRatingSubscores)[] = [
  "appearance",
  "performance",
  "wheelsFitment",
  "interior",
  "modifications",
];

/** What each category is called for this kind of vehicle. The stored keys
 * never change (old ratings, posters and the leaderboard all read them);
 * only `interior` reads as Cockpit for a bike or an ATV/UTV, since the
 * rating scores the seat, bars and controls (or a side-by-side's cab)
 * there instead. */
export function subscoreLabels(kind: VehicleKind = "car"): Record<keyof BuildRatingSubscores, string> {
  return {
    appearance: "Appearance",
    performance: "Performance",
    wheelsFitment: "Wheels/Fitment",
    interior: kind === "bike" || kind === "atv" ? "Cockpit" : "Interior",
    modifications: "Modifications",
  };
}

/** How a build's style reads in its breakdown: what it was judged as,
 * and who the category that counts less is for (blend-score LESSER_FACET). */
export const BUILD_STYLE_COPY: Record<BuildStyle, { label: string; plural: string }> = {
  looks: { label: "Show & stance", plural: "show and stance builds" },
  speed: { label: "Speed build", plural: "speed builds" },
  offroad: { label: "Off-road", plural: "off-road builds" },
  exotic: { label: "Exotic", plural: "exotics" },
  classic: { label: "Original classic", plural: "original classics" },
  general: { label: "All-rounder", plural: "" },
};
