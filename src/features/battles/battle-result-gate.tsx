"use client";

import { useEffect, useState } from "react";
import { BattleResultSequence } from "@/features/battles/battle-result-sequence";
import { useHideBottomNav } from "@/lib/ui/use-hide-bottom-nav";
import type { BattleView } from "@/lib/battles/load";

const LEAVE_MS = 500;

/** On the battle page, the first visit after a day's battles end opens on
 * their results, full screen, one after another, before today's
 * matchups. The last one's button lifts it away to reveal today's. */
export function BattleResultGate({ views, isAuthenticated }: { views: BattleView[]; isAuthenticated: boolean }) {
  const [state, setState] = useState<"open" | "leaving" | "gone">("open");
  useHideBottomNav(state === "open");
  useEffect(() => {
    if (state !== "leaving") return;
    const t = setTimeout(() => setState("gone"), LEAVE_MS);
    return () => clearTimeout(t);
  }, [state]);

  if (state === "gone") return null;
  return (
    <div
      className={`fixed inset-0 z-[70] transition-[opacity,transform] duration-500 ease-[var(--ease-ios)] ${
        state === "leaving" ? "pointer-events-none -translate-y-6 opacity-0" : "animate-fade-in"
      }`}
    >
      <BattleResultSequence
        views={views}
        isAuthenticated={isAuthenticated}
        height="100dvh"
        insetTop="env(safe-area-inset-top)"
        insetBottom="env(safe-area-inset-bottom)"
        onDone={() => setState("leaving")}
        doneLabel="Today's battles"
        skippable
      />
    </div>
  );
}
