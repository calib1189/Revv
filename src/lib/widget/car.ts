import { RANK_LABELS, RANK_TEXT_COLORS, tierProgress } from "@/lib/rating/rank";
import type { RankMovement } from "@/lib/leaderboard/movement";
import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";
import { SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import type { VehicleKind } from "@/lib/vehicles/category";

/**
 * What the iPhone home screen widget shows for a car: everything is
 * already formatted, so the Swift side (ios/App/SorzaWidget) only lays
 * it out and never has to know how scores, tiers or ranks work. Read
 * live from the car's active build every time; nothing here is stored.
 */
export interface WidgetCar {
  vehicleId: string;
  /** Nickname, else make and model: what the leaderboard calls it. */
  title: string;
  /** "2004 Nissan 350Z", under the title. */
  subtitle: string;
  username: string;
  /** A resized copy of the car's main photo, or null without one. */
  photoUrl: string | null;
  /** "89.85", or null before the car's been rated. */
  score: string | null;
  tier: string | null;
  /** The tier's colour as hex, for drawing on the dark widget. */
  tierColor: string | null;
  /** Place on the leaderboard, for an approved car on a board. */
  rank: number | null;
  /** "▲3", "▼1" or "NEW" over the last day, or null if it didn't move. */
  movement: string | null;
  /** "1.25 to Diamond", or null at the top tier or unrated. */
  nextTier: string | null;
  /** 0–1 through the current tier's band (1 at the top tier), for the
   * progress bar; null unrated. */
  progress: number | null;
  /** The score out of 100 as 0–1, for the ring: full means 100/100. */
  fill: number | null;
  /** The five rating categories, 0–100, in display order; empty unrated. */
  subscores: { label: string; value: number }[];
  /** Where the widget opens in the app. */
  url: string;
}

export interface WidgetCarInput {
  vehicleId: string;
  nickname: string | null;
  year: number | null;
  make: string;
  model: string;
  username: string;
  photoUrl: string | null;
  score: number | null;
  rank: number | null;
  movement: RankMovement | undefined;
  subscores?: BuildRatingSubscores | null;
  kind?: VehicleKind;
}

export function formatMovement(movement: RankMovement | undefined): string | null {
  if (!movement) return null;
  if (movement.kind === "new") return "NEW";
  if (movement.places === 0) return null;
  return `${movement.kind === "up" ? "▲" : "▼"}${movement.places}`;
}

/** Photos go through the site's image resizer, so a widget refresh pulls
 * a few dozen kilobytes from the CDN instead of the full upload from
 * storage. 640 wide covers the medium widget at 3x. */
export function widgetPhotoUrl(siteUrl: string, source: string): string {
  return `${siteUrl}/_next/image?url=${encodeURIComponent(source)}&w=640&q=75`;
}

export function buildWidgetCar(input: WidgetCarInput, siteUrl: string): WidgetCar {
  const progress = input.score == null ? null : tierProgress(input.score);
  return {
    vehicleId: input.vehicleId,
    title: input.nickname?.trim() || `${input.make} ${input.model}`.trim() || "My car",
    subtitle: [input.year, input.make, input.model].filter(Boolean).join(" "),
    username: input.username,
    photoUrl: input.photoUrl ? widgetPhotoUrl(siteUrl, input.photoUrl) : null,
    score: input.score == null ? null : input.score.toFixed(2),
    tier: progress ? RANK_LABELS[progress.tier] : null,
    tierColor: progress ? RANK_TEXT_COLORS[progress.tier] : null,
    rank: input.score == null ? null : input.rank,
    movement: input.score == null ? null : formatMovement(input.movement),
    nextTier:
      progress?.next && progress.pointsToNext != null
        ? `${progress.pointsToNext.toFixed(2)} to ${RANK_LABELS[progress.next]}`
        : null,
    progress: progress ? Math.round(progress.withinTier * 1000) / 1000 : null,
    fill: input.score == null ? null : Math.min(1, Math.max(0, Math.round(input.score * 10) / 1000)),
    subscores:
      input.score != null && input.subscores
        ? SUBSCORE_ORDER.map((key) => ({
            // "Wheels/Fitment" is too long for a widget row.
            label: key === "wheelsFitment" ? "Fitment" : subscoreLabels(input.kind)[key],
            value: Math.round(input.subscores![key]),
          }))
        : [],
    url: `${siteUrl}/garage/${input.vehicleId}`,
  };
}

/** The order the widget flips through someone's cars: rated cars best
 * score first, then unrated ones in reverse of the order given (the
 * owner's list is newest first, so unrated go oldest first). */
export function orderWidgetVehicles(cars: { id: string; score: number | null }[]): string[] {
  const rated = cars.filter((c) => c.score != null).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const unrated = cars.filter((c) => c.score == null).reverse();
  return [...rated, ...unrated].map((c) => c.id);
}
