"use client";

import { useState } from "react";
import { BattleResultReveal } from "@/features/battles/battle-result-reveal";
import { markBattleResultsSeen } from "@/lib/battles/seen";
import type { BattleView } from "@/lib/battles/load";

/**
 * A day's Build Battle results, one reveal after another: segments up
 * top show how many and which one this is, "Next result" plays the next,
 * and the last one hands on to today's battles. The day counts as seen
 * once its last result is on screen, so leaving partway brings the rest
 * back next time.
 */
export function BattleResultSequence({
  views,
  isAuthenticated,
  height,
  insetTop,
  insetBottom,
  onDone,
  doneLabel,
  skippable = false,
}: {
  views: BattleView[];
  isAuthenticated: boolean;
  height: string;
  insetTop?: string;
  insetBottom?: string;
  onDone: () => void;
  doneLabel?: string;
  /** A Skip button that jumps past the rest (the full-screen gate on the
   * battle page; the feed's copy is swiped past instead). */
  skippable?: boolean;
}) {
  const [index, setIndex] = useState(0);
  if (views.length === 0) return null;
  const view = views[Math.min(index, views.length - 1)];
  const last = index >= views.length - 1;
  return (
    // Re-keyed per result so each one plays its own reveal from the start.
    <div key={view.id} className="animate-fade-in" style={{ height }}>
      <BattleResultReveal
        view={view}
        isAuthenticated={isAuthenticated}
        height={height}
        insetTop={insetTop}
        insetBottom={insetBottom}
        progress={{ index, total: views.length }}
        onSeen={last ? () => markBattleResultsSeen(view.dateKey) : undefined}
        onNext={last ? onDone : () => setIndex((i) => i + 1)}
        nextLabel={last ? doneLabel : "Next result"}
        onSkip={
          skippable && !last
            ? () => {
                markBattleResultsSeen(views[views.length - 1].dateKey);
                onDone();
              }
            : undefined
        }
      />
    </div>
  );
}
