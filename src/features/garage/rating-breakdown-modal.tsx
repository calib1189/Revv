"use client";

import { useState } from "react";
import { RANK_LABELS, rankForScore, tierColorVar } from "@/lib/rating/rank";
import { Sheet } from "@/components/ui/sheet";
import { ProgressRing } from "@/components/ui/progress-ring";
import { RatingSparkline } from "@/features/garage/rating-sparkline";
import { formatDateOnly } from "@/lib/format/date";
import type { BuildRatingSubscores, RatingBasis } from "@/lib/providers/rating-provider";
import { BUILD_STYLE_COPY, SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import { isBuildStyle, LESSER_FACET } from "@/lib/rating/blend-score";
import type { VehicleKind } from "@/lib/vehicles/category";

export interface RatingHistoryPoint {
  score: number;
  ratedAt: string;
}

const SUBSCORE_KEYS = SUBSCORE_ORDER;

/** A build rated under the old (style/execution/mods/photography) or a
 * future taxonomy would otherwise render `undefined` for whichever keys
 * don't match — this is what makes that case fall back to the "rated
 * before subscores existed" message instead, same as truly missing
 * subscores. */
function hasCompleteSubscores(
  subscores: BuildRatingSubscores | null,
): subscores is BuildRatingSubscores {
  return !!subscores && SUBSCORE_KEYS.every((key) => typeof subscores[key] === "number");
}

/** Wraps whatever badge/score text a page already shows and makes it
 * open a breakdown sheet — the "tap a rank badge to see sub-scores and a
 * percentile" mechanic. `subscores`/`topPercent` are null for a build
 * rated before subscores existed, or with too small a population to
 * mean anything (see computeTopPercent) — the sheet still opens, it just
 * says so instead of showing an empty bar chart or a fabricated number. */
export function RatingBreakdownTrigger({
  score,
  subscores,
  topPercent,
  history = [],
  kind = "car",
  children,
  className = "min-w-0 text-left",
}: {
  className?: string;
  /** A bike's interior score reads as Cockpit. */
  kind?: VehicleKind;
  score: number;
  subscores: (BuildRatingSubscores & RatingBasis) | null;
  topPercent: number | null;
  /** Oldest first. Fewer than 2 points isn't a trend, so the chart only
   * renders once there's an actual second data point to compare against. */
  history?: RatingHistoryPoint[];
  children: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const tier = rankForScore(score);
  const validSubscores = hasCompleteSubscores(subscores) ? subscores : null;
  const labels = subscoreLabels(kind);
  // What the build was judged as, saved with ratings since Dec 2026.
  const style = validSubscores && isBuildStyle(subscores?.style) ? subscores.style : null;
  const lesser = style ? LESSER_FACET[style] : null;

  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} aria-haspopup="dialog" className={className}>
        {children}
      </button>

      {/* The shared sheet: portaled to the body (a fixed overlay inside the
          score card could be clipped by it), with Escape, focus and the
          scroll lock handled. */}
      <Sheet open={isOpen} onClose={() => setIsOpen(false)} title="Breakdown">
        <div className="mb-6 flex items-center gap-4">
          <ProgressRing value={score / 100} size={72} stroke={7} color={tierColorVar(tier)} label={`Build score ${score.toFixed(2)} out of 100`}>
            <span className="numeral text-[0.9375rem] leading-none">{score.toFixed(1)}</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-[1.125rem] font-bold" style={{ color: tierColorVar(tier) }}>
              {RANK_LABELS[tier]} · <span className="numeral">{score.toFixed(2)}</span>
            </p>
            {topPercent != null && (
              <p className="mt-0.5 text-[0.875rem] text-muted">Top {topPercent}% of rated builds on SORZA</p>
            )}
          </div>
        </div>

        {style && (
          <div className="mb-3 px-1">
            <p className="micro-label text-muted">Judged as</p>
            <p className="mt-0.5 text-[0.9375rem] font-semibold">{BUILD_STYLE_COPY[style].label}</p>
            <p className="mt-0.5 text-[0.8125rem] text-muted">
              {lesser
                ? `On ${BUILD_STYLE_COPY[style].plural}, a low ${labels[lesser]} score costs less.`
                : "Every category counts the same."}
            </p>
          </div>
        )}

        {validSubscores ? (
          <div className="glass-inset flex flex-col gap-4 rounded-[20px] p-4">
            {SUBSCORE_KEYS.map((key) => (
              <div key={key}>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[0.875rem] font-medium">
                    {labels[key]}
                    {key === lesser && <span className="font-normal text-muted"> · counts less</span>}
                  </span>
                  <span className="numeral text-[0.875rem]">{validSubscores[key].toFixed(0)}</span>
                </div>
                <div className="h-[6px] w-full overflow-hidden rounded-full bg-foreground/10">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${validSubscores[key]}%`, background: tierColorVar(tier) }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-[0.9375rem] text-muted">
            This build was rated before subscores existed. Re-rate it to see a full breakdown.
          </p>
        )}

        {history.length >= 2 && (
          <div className="mt-6 border-t border-border pt-5">
            <p className="mb-2 text-[0.8125rem] font-semibold">Rating history</p>
            <RatingSparkline scores={history.map((h) => h.score)} />
            <p className="mt-2 text-xs text-muted">
              {history.length} ratings since {formatDateOnly(history[0].ratedAt)}
            </p>
          </div>
        )}
      </Sheet>
    </>
  );
}
