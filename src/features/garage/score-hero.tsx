import { ChevronRightIcon } from "@/components/ui/icons";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { rankForScore, RANK_LABELS, tierColorVar } from "@/lib/rating/rank";
import { SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";
import type { VehicleKind } from "@/lib/vehicles/category";

/** The five subscores, or null when any is missing: a build rated under
 * the old (style/execution/mods/photography) taxonomy, or before
 * subscores existed, would otherwise render `undefined` for whichever
 * keys don't match. */
export function completeSubscores<T extends BuildRatingSubscores>(subscores: T | null | undefined): T | null {
  return subscores && SUBSCORE_ORDER.every((key) => typeof subscores[key] === "number") ? subscores : null;
}

/** The build score as the headline of a vehicle page, set like a
 * magazine's verdict box: a quiet label and the tier on one line, the
 * number itself very large, a hairline that fills to the score in the
 * tier's colour, then the five category scores read straight off the
 * rating. Presentational only — callers wrap it in a
 * RatingBreakdownTrigger to make it open the breakdown sheet. Used by
 * both the owner's RateBuildPanel and the visitor view, so the two read
 * as the same object. Every figure comes from props (the saved rating). */
export function ScoreHero({
  score,
  bonus = 0,
  subscores = null,
  kind = "car",
  topPercent = null,
  caption = "Full breakdown",
}: {
  score: number;
  /** What battle wins and star ratings add on top of the AI's score
   * (lib/rating/score-bonus.ts); shown as a line when there is any. */
  bonus?: number;
  /** The five categories; left out (or incomplete) hides the rows. */
  subscores?: BuildRatingSubscores | null;
  kind?: VehicleKind;
  /** "Top N% of rated builds", when the population means anything. */
  topPercent?: number | null;
  caption?: string;
}) {
  const tier = rankForScore(score);
  const Icon = RANK_MATERIAL_ICONS[tier];
  const color = tierColorVar(tier);
  const rows = completeSubscores(subscores);
  const labels = subscoreLabels(kind);

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="micro-label text-muted">SORZA score</p>
        <p className="flex items-center gap-1.5">
          <Icon className="h-6 w-6 flex-shrink-0" />
          <span className="micro-label text-[0.6875rem]" style={{ color }}>
            {RANK_LABELS[tier]}
          </span>
        </p>
      </div>

      <p
        className="mt-2 flex items-baseline gap-2"
        aria-label={`Build score ${score.toFixed(2)} out of 100, ${RANK_LABELS[tier]} tier`}
      >
        <span className="numeral text-[4.75rem] font-bold leading-[0.9] tracking-[-0.055em] sm:text-[5.5rem]">
          {score.toFixed(2)}
        </span>
        <span className="numeral text-[1.0625rem] text-muted">/ 100</span>
      </p>

      {/* The hairline is the score out of 100, in the tier's colour. */}
      <div className="mt-4 h-[3px] w-full overflow-hidden rounded-full bg-foreground/10" aria-hidden>
        <div className="h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </div>

      {(bonus > 0 || topPercent != null) && (
        <div className="mt-2.5 flex items-start justify-between gap-3 text-[0.8125rem] text-muted">
          <p className="numeral min-w-0">
            {bonus > 0 && (
              <>
                AI {Math.max(0, score - bonus).toFixed(2)} · <span className="text-foreground">+{bonus.toFixed(2)}</span>{" "}
                battles and ratings
              </>
            )}
          </p>
          {topPercent != null && (
            <p className="numeral flex-shrink-0 font-medium text-foreground">Top {topPercent}%</p>
          )}
        </div>
      )}

      {rows && (
        <dl className="mt-6 flex flex-col gap-3">
          {SUBSCORE_ORDER.map((key) => (
            <div key={key} className="grid grid-cols-[7.25rem_1fr_2.25rem] items-center gap-3">
              <dt className="truncate text-[0.875rem] text-foreground/85">{labels[key]}</dt>
              <div className="h-[5px] overflow-hidden rounded-full bg-foreground/[0.08]" aria-hidden>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.max(2, Math.min(100, rows[key]))}%`, background: color }}
                />
              </div>
              <dd className="numeral text-right text-[0.9375rem]">{rows[key].toFixed(0)}</dd>
            </div>
          ))}
        </dl>
      )}

      {caption && (
        <p className="mt-5 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-foreground/80">
          {caption}
          <ChevronRightIcon className="h-3.5 w-3.5" />
        </p>
      )}
    </div>
  );
}

/** "Why this score" / "What's holding it back" — the AI's reasoning,
 * set as two short readable paragraphs under the score. */
export function ScoreReasons({
  strengths,
  limitingFactors,
  fallback,
}: {
  strengths: string | null;
  limitingFactors: string | null;
  /** Older ratings only have a one-paragraph summary. */
  fallback?: string | null;
}) {
  if (!strengths && !limitingFactors && !fallback) return null;
  return (
    <div className="mt-6 flex flex-col gap-5 border-t border-border pt-6">
      {strengths ? (
        <>
          <div>
            <p className="micro-label text-muted">Why this score</p>
            <p className="mt-2 text-[0.9375rem] leading-relaxed text-foreground/85">{strengths}</p>
          </div>
          {limitingFactors && (
            <div>
              <p className="micro-label text-muted">What&apos;s holding it back</p>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-foreground/85">{limitingFactors}</p>
            </div>
          )}
        </>
      ) : (
        fallback && <p className="text-[0.9375rem] leading-relaxed text-foreground/85">{fallback}</p>
      )}
    </div>
  );
}
