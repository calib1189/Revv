import Link from "next/link";
import { CheckIcon, ChevronRightIcon, FlameIcon, StarIcon } from "@/components/ui/icons";
import { PointsIcon } from "@/components/ui/points-icon";
import { ChestOpener } from "@/features/daily/chest-opener";
import { PushNudge } from "@/features/push/push-nudge";
import { StreakRestoreCard } from "@/features/daily/streak-restore-card";
import type { RepairOffer } from "@/lib/streak/repair";
import type { Streak } from "@/lib/daily/streak";
import type { ReadyChest } from "@/lib/streak/ready-chest";

export interface TodayProgress {
  entered: boolean;
  voted: boolean;
  ratedRides: boolean;
  /** Cars in today's Rate the Ride round. */
  rideTotal: number;
  /** There's a Build Battle today (its vote counts for the streak too). */
  battleOpen: boolean;
  battleVoted: boolean;
}

/** Your streak at a glance: the count, your points, and today's garage
 * if it's still closed. Opening the app keeps the streak, and every day
 * of it earns a garage (the Pulse shows it too). */
export function DailyProgress({
  streak,
  readyChest,
  repairOffer,
  points,
}: {
  streak: Streak;
  /** An earned garage you haven't opened yet, and who you are (for the
   * reveal's preview of a cosmetic on you). */
  readyChest: ReadyChest | null;
  /** A lost streak that can still be restored. */
  repairOffer: RepairOffer | null;
  points: number;
}) {
  const lit = streak.activeToday && streak.current > 0;
  const status = lit
    ? "Kept for today"
    : streak.atRisk
      ? "Missed yesterday. Open SORZA today"
      : streak.current > 0
        ? "Open SORZA today to keep it"
        : "Open SORZA every day for a streak";

  return (
    <div className="glass-raised elev-1 flex flex-col gap-5 rounded-[24px] p-5">
      {/* The streak, big: the flame (lit once today counts) and the count,
          with your points tucked to one side. */}
      <div className="flex items-center gap-3.5">
        <span
          className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full ${
            lit ? "bg-accent/15 text-accent" : "bg-foreground/[0.06] text-muted"
          }`}
        >
          <FlameIcon className={`h-7 w-7 ${lit ? "flame-flicker" : ""}`} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="numeral text-[2.25rem] font-bold leading-none tracking-[-0.03em]">{streak.current}</span>
            <span className="text-[0.9375rem] font-semibold">day streak</span>
          </p>
          <p className={`mt-1 text-[0.8125rem] font-medium ${lit || streak.current === 0 ? "text-muted" : "text-accent"}`}>
            {status}
          </p>
        </div>
        <Link
          href="/store"
          className="pressable numeral flex h-9 flex-shrink-0 items-center gap-1 rounded-full bg-foreground/[0.06] pl-2.5 pr-2 text-[0.8125rem] font-semibold"
          aria-label={`${points} Coins`}
        >
          <PointsIcon className="h-4 w-4" />
          {points.toLocaleString()}
          <ChevronRightIcon className="h-3 w-3 text-muted" />
        </Link>
      </div>
      {repairOffer && <StreakRestoreCard offer={repairOffer} balance={points} />}
      {readyChest && (
        <ChestOpener chestDate={readyChest.chestDate} username={readyChest.username} avatarUrl={readyChest.avatarUrl} />
      )}
      <PushNudge />
    </div>
  );
}

/** The way into Rate the Ride from the Daily page. */
export function RideEntryCard({ total, rated }: { total: number; rated: number }) {
  const done = total > 0 && rated >= total;
  const subtitle =
    total === 0
      ? "You've rated every car so far"
      : done
        ? "Done for today. New rides tomorrow"
        : rated === 0
          ? `${total} ${total === 1 ? "ride is" : "rides are"} waiting for your rating`
          : `${rated} of ${total} rated`;
  return (
    <Link href="/daily/rate" className="pressable glass-raised elev-1 flex items-center gap-4 rounded-[22px] p-4">
      <span
        className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[14px] ${
          done ? "bg-foreground/[0.06] text-muted" : "bg-accent/15 text-accent"
        }`}
      >
        {done ? <CheckIcon className="h-6 w-6" /> : <StarIcon className="h-6 w-6" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[1.0625rem] font-semibold">Rate the Ride</span>
        <span className="block text-[0.8125rem] text-muted">{subtitle}</span>
      </span>
      <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted" />
    </Link>
  );
}
