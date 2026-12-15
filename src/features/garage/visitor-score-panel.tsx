import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";
import { ChevronRightIcon } from "@/components/ui/icons";
import { RatingBreakdownTrigger, type RatingHistoryPoint } from "@/features/garage/rating-breakdown-modal";
import { ScoreHero, ScoreReasons } from "@/features/garage/score-hero";
import type { BuildRatingSubscores, RatingBasis } from "@/lib/providers/rating-provider";
import type { VehicleKind } from "@/lib/vehicles/category";

/** A visitor's view of a rated car's verdict: the score with its five
 * categories, the AI's reasoning, then the dare. Most visitors here came
 * from a shared score ("Think yours can beat it?"), so it's answered on
 * the spot. A visitor's ?ref= is already remembered (CaptureInviteRef),
 * so signing up from here still credits whoever shared it. */
export function VisitorScorePanel({
  score,
  bonus,
  subscores,
  topPercent,
  history,
  kind,
  strengths,
  limitingFactors,
  summary,
  signedIn,
}: {
  score: number;
  bonus: number;
  subscores: (BuildRatingSubscores & RatingBasis) | null;
  topPercent: number | null;
  history: RatingHistoryPoint[];
  kind: VehicleKind;
  strengths: string | null;
  limitingFactors: string | null;
  /** Older ratings only have a one-paragraph summary. */
  summary: string | null;
  signedIn: boolean;
}) {
  return (
    <div>
      <RatingBreakdownTrigger
        score={score}
        subscores={subscores}
        topPercent={topPercent}
        history={history}
        kind={kind}
        className="pressable block w-full rounded-[20px] text-left"
      >
        <ScoreHero score={score} bonus={bonus} subscores={subscores} kind={kind} topPercent={topPercent} />
      </RatingBreakdownTrigger>
      <ScoreReasons strengths={strengths} limitingFactors={limitingFactors} fallback={summary} />

      <div className="mt-8 rounded-[24px] bg-foreground/[0.05] px-5 py-6 text-center">
        <p className="text-[1.25rem] font-bold tracking-[-0.02em]">
          Think yours can beat <span className="numeral">{score.toFixed(2)}</span>?
        </p>
        <p className="mt-1 text-[0.875rem] text-muted">Same AI, same five categories.</p>
        <Link
          href={signedIn ? "/score" : "/signup"}
          className={buttonClassName("primary", "mt-5 h-12 w-full gap-1.5 text-[1rem] font-semibold")}
        >
          Score your car free
          <ChevronRightIcon className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
