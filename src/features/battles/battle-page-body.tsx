import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { BattleStack } from "@/features/battles/battle-stack";
import { BATTLE_POINTS } from "@/lib/points/values";
import { SKIP_LINE } from "@/lib/battles/skip-line";
import type { BattleView } from "@/lib/battles/load";
import { PastBattles } from "@/features/battles/past-battles";

/** Everything under the app's header (and above the tab bar, signed in). */
export function battleScreenHeight(isAuthenticated: boolean): string {
  return `max(560px, calc(100dvh - 3.5rem - env(safe-area-inset-top)${isAuthenticated ? " - var(--bottom-nav-h)" : ""}))`;
}

/** The battle page: today's battles as a full-screen versus screen,
 * one at a time, the rules in one short block under it, and the recent
 * results by day. */
export function BattlePageBody({
  today,
  startId,
  past = [],
  isAuthenticated,
  viewerUsername,
}: {
  /** Today's battles, up to three. */
  today: BattleView[];
  /** Which of them to open on. */
  startId: string | null;
  /** Finished battles, newest first. */
  past?: BattleView[];
  isAuthenticated: boolean;
  viewerUsername: string | null;
}) {
  const fullHeight = battleScreenHeight(isAuthenticated);
  return (
    <div className="flex w-full flex-1 flex-col">
      {today.length > 0 ? (
        <div className="mx-auto w-full max-w-xl">
          <BattleStack
            views={today}
            startId={startId ?? today[0].id}
            isAuthenticated={isAuthenticated}
            viewerUsername={viewerUsername}
            height={fullHeight}
          />
        </div>
      ) : (
        <div className="mx-auto w-full max-w-xl px-4 pt-8 sm:px-6 sm:pt-12">
          <PageHeader title="Build Battle" className="mb-5" />
          <EmptyState
            card
            title="No battle yet today"
            body="Today's matchups go up shortly after midnight Central. Get your car scored and approved to be in one."
            action={
              <Link href="/score" className="pressable inline-flex h-11 items-center rounded-full bg-accent px-5 text-[0.9375rem] font-semibold text-white">
                Get your car scored
              </Link>
            }
          />
        </div>
      )}

      <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 pb-16 pt-8 sm:px-6">
        <section className="glass-raised elev-1 rounded-[22px] p-5 text-[0.875rem] leading-relaxed text-muted">
          <p className="mb-2 text-[0.9375rem] font-semibold text-foreground">How it works</p>
          <p>
            Every day at midnight Central, three new matchups go up between approved builds. Vote in each for the better
            one: +{BATTLE_POINTS.voted} Coins for voting and +{BATTLE_POINTS.calledIt} more if you call a winner, once a
            day each. Results show the next day.
          </p>
          <p className="mt-2">
            The winning car&apos;s owner gets +{BATTLE_POINTS.win} Coins, or +{BATTLE_POINTS.upsetWin} for an upset: when
            the crowd picks the car SORZA scored lower. Scores stay hidden until you vote, so you judge the build, not the
            number.
          </p>
          <p className="mt-2">
            Want your car in sooner? Skip the line from your car&apos;s page for {SKIP_LINE.price} Coins. Your car leads one of
            the next battles against the closest score, and if it doesn&apos;t get one within {SKIP_LINE.expiresDays} days, the
            Coins come back.
          </p>
        </section>

        <PastBattles battles={past} seeAll />
      </div>
    </div>
  );
}
