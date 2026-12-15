import Link from "next/link";
import { ChevronRightIcon } from "@/components/ui/icons";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { JumpToMeButton } from "@/features/leaderboard/jump-to-me";
import { rankForScore } from "@/lib/rating/rank";
import type { LeaderboardEntry } from "@/lib/leaderboard/compose-leaderboard";
import { pointsBehind } from "@/lib/leaderboard/tier-groups";

/** The viewer's own standing, pinned directly under the filters — on a
 * board of fifty the first question is always "where am I". Tapping it
 * takes you to your place on the board (your own row still opens the
 * car), with how far you are from the place above. On the main board
 * it also gives your place among cars like yours, which opens that board. */
export function ViewerStandingCard({
  rank,
  entry,
  total,
  aheadScore,
  inCategory,
}: {
  rank: number;
  entry: LeaderboardEntry;
  /** How many builds are on the board, or null when it was cut off at
   * the page's limit (the real count is larger). */
  total: number | null;
  /** Score of the build one place above, or null when the viewer leads. */
  aheadScore: number | null;
  /** Your place on your car's own category board. */
  inCategory?: { rank: number; label: string; href: string } | null;
}) {
  const tier = rankForScore(entry.score);
  const Icon = RANK_MATERIAL_ICONS[tier];
  const gap = aheadScore === null ? null : pointsBehind(aheadScore, entry.score);

  return (
    <div className="glass-raised elev-1 overflow-hidden rounded-[18px]">
      <JumpToMeButton className="pressable flex w-full items-center gap-3 px-3.5 py-2.5 text-left">
        <Icon className="h-9 w-9 flex-shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="micro-label block text-muted">Your position</span>
        <span className="mt-0.5 block truncate text-[0.9375rem] font-semibold">{entry.vehicleTitle}</span>
        <span className="mt-0.5 block truncate text-[0.75rem] text-muted">
          {gap === null ? (
            "Leading the board"
          ) : gap === 0 ? (
            <>Tied with No.&nbsp;{rank - 1}</>
          ) : (
            <>
              <span className="numeral text-foreground">{gap.toFixed(2)}</span> behind No.&nbsp;{rank - 1}
            </>
          )}
        </span>
      </span>
      <span className="flex-shrink-0 text-right">
        <span className="numeral block text-[1.125rem] leading-none">
          <span className="text-[0.75rem] text-muted">No.&nbsp;</span>
          {rank}
        </span>
        <span className="numeral mt-1 block text-[0.6875rem] text-muted">{total === null ? "Top 50" : `of ${total}`}</span>
      </span>
      </JumpToMeButton>
      {inCategory && (
        <Link href={inCategory.href} className="pressable relative flex w-full items-center gap-3 px-3.5 py-2.5 text-[0.8125rem]">
          <span aria-hidden className="absolute inset-x-3.5 top-0 h-px bg-border" />
          <span className="min-w-0 flex-1 truncate text-muted">
            <span className="numeral font-semibold text-foreground">No.&nbsp;{inCategory.rank}</span> in {inCategory.label}
          </span>
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted" />
        </Link>
      )}
    </div>
  );
}
