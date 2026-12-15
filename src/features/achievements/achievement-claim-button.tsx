"use client";

import { useState, useTransition } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { PointsIcon } from "@/components/ui/points-icon";
import { claimAchievementPointsAction } from "@/features/achievements/actions";

/** The one interactive piece inside an otherwise-presentational
 * AchievementBadge (passed in as its `footer`) — keeps the badge itself
 * a plain server component while this one small piece owns the claim
 * state, same composition pattern as any client island. */
export function AchievementClaimButton({
  achievementId,
  points,
}: {
  achievementId: string;
  points: number;
}) {
  const [claimed, setClaimed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (claimed) {
    return (
      <span className="mt-1 flex h-9 items-center gap-1 text-[0.75rem] font-medium text-accent">
        <CheckIcon className="h-3.5 w-3.5" />
        Claimed
      </span>
    );
  }

  return (
    <div className="mt-1 flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={() => {
          setError(null);
          startTransition(async () => {
            try {
              const result = await claimAchievementPointsAction(achievementId);
              if (result.error && !result.alreadyClaimed) setError(result.error);
              else setClaimed(true);
            } catch {
              setError("Couldn't claim. Try again.");
            }
          });
        }}
        disabled={isPending}
        aria-label={`Claim ${points} Coins`}
        className="pressable flex h-9 items-center gap-1 rounded-full bg-accent px-3.5 text-[0.75rem] font-semibold text-accent-foreground disabled:opacity-60"
      >
        <PointsIcon className="h-3.5 w-3.5" />
        {isPending ? "Claiming…" : `Claim ${points}`}
      </button>
      {error && (
        <p className="text-[0.6875rem] text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
