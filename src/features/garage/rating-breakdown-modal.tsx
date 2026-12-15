"use client";

import { useState } from "react";
import { RANK_LABELS, rankForScore, tierColorVar, tierProgress } from "@/lib/rating/rank";
import { Sheet } from "@/components/ui/sheet";
import { RatingSparkline } from "@/features/garage/rating-sparkline";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { completeSubscores } from "@/features/garage/score-hero";
import { formatDateOnly } from "@/lib/format/date";
import type { BuildRatingSubscores, RatingBasis } from "@/lib/providers/rating-provider";
import { BUILD_STYLE_COPY, SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import { isBuildStyle, LESSER_FACET } from "@/lib/rating/blend-score";
import type { VehicleKind } from "@/lib/vehicles/category";

export interface RatingHistoryPoint {
  score: number;
  ratedAt: string;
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
  const progress = tierProgress(score);
  const tier = rankForScore(score);
  const Icon = RANK_MATERIAL_ICONS[tier];
  const color = tierColorVar(tier);
  const validSubscores = completeSubscores(subscores);
  const labels = subscoreLabels(kind);
  // What the build was judged as, saved with ratings since Dec 2026.
  const style = validSubscores && isBuildStyle(validSubscores.style) ? validSubscores.style : null;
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
        {/* The verdict: tier, the number at full precision, where it sits. */}
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5">
              <Icon className="h-6 w-6 flex-shrink-0" />
              <span className="micro-label text-[0.6875rem]" style={{ color }}>
                {RANK_LABELS[tier]}
              </span>
            </p>
            <p className="numeral mt-2 text-[3.5rem] font-bold leading-[0.9] tracking-[-0.05em]">
              {score.toFixed(2)}
            </p>
          </div>
          {topPercent != null && (
            <div className="flex-shrink-0 pb-1 text-right">
              <p className="numeral text-[1.375rem] leading-none">Top {topPercent}%</p>
              <p className="mt-1 text-[0.75rem] text-muted">of rated builds</p>
            </div>
          )}
        </div>
        <p className="mt-3 text-[0.8125rem] text-muted">
          {progress.next && progress.pointsToNext != null ? (
            <>
              <span className="numeral text-foreground">{progress.pointsToNext.toFixed(2)}</span> to{" "}
              <span className="font-semibold" style={{ color: tierColorVar(progress.next) }}>
                {RANK_LABELS[progress.next]}
              </span>
            </>
          ) : (
            "The top tier"
          )}
        </p>

        {validSubscores ? (
          <dl className="mt-6 flex flex-col gap-4 border-t border-border pt-5">
            {SUBSCORE_ORDER.map((key) => (
              <div key={key}>
                <div className="mb-2 flex items-baseline justify-between gap-3">
                  <dt className="text-[0.9375rem] font-medium">
                    {labels[key]}
                    {key === lesser && <span className="font-normal text-muted"> · counts less</span>}
                  </dt>
                  <dd className="numeral text-[1.0625rem]">{validSubscores[key].toFixed(0)}</dd>
                </div>
                <div className="h-[6px] w-full overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.max(2, Math.min(100, validSubscores[key]))}%`, background: color }}
                  />
                </div>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-6 border-t border-border pt-5 text-[0.9375rem] text-muted">
            This build was rated before subscores existed. Re-rate it to see a full breakdown.
          </p>
        )}

        {style && (
          <div className="mt-6 rounded-[16px] bg-foreground/[0.05] px-4 py-3.5">
            <p className="micro-label text-muted">Judged as</p>
            <p className="mt-1 text-[0.9375rem] font-semibold">{BUILD_STYLE_COPY[style].label}</p>
            <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
              {lesser
                ? `On ${BUILD_STYLE_COPY[style].plural}, a low ${labels[lesser]} score costs less.`
                : "Every category counts the same."}
            </p>
          </div>
        )}

        {history.length >= 2 && (
          <div className="mt-6 border-t border-border pt-5">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <p className="micro-label text-muted">Rating history</p>
              <p className="text-[0.75rem] text-muted">
                {history.length} ratings since {formatDateOnly(history[0].ratedAt)}
              </p>
            </div>
            <div style={{ color }}>
              <RatingSparkline scores={history.map((h) => h.score)} />
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
