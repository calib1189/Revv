"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { HEADER_HEIGHT } from "@/components/shell/tab-pager-shell";
import { BattleResultSequence } from "@/features/battles/battle-result-sequence";
import type { BattleView } from "@/lib/battles/load";
import { markBattleResultsSeen } from "@/lib/battles/seen";

/** Marks today's battle slide in the feed, so "Next battle" can scroll to it. */
export const BATTLE_SLIDE_ATTR = "data-battle-slide";

/** Yesterday's Build Battle results as a feed slide: each reveal plays in
 * turn once it's scrolled to, and the last one's "Next battle" goes on to
 * today's battle, in the feed when it's there, or its page when it isn't
 * (already voted). The day counts as seen as soon as the slide is on
 * screen, so the feed shows each day's results once and not again. */
export function BattleResultSlide({
  views,
  isAuthenticated,
  slideHeight,
}: {
  views: BattleView[];
  isAuthenticated: boolean;
  slideHeight: string;
}) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const dateKey = views[views.length - 1]?.dateKey;

  useEffect(() => {
    const el = ref.current;
    if (!el || !dateKey) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        markBattleResultsSeen(dateKey);
        observer.disconnect();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [dateKey]);

  function next() {
    const feed = ref.current?.parentElement?.closest(".snap-y") ?? document;
    const today = feed.querySelector<HTMLElement>(`[${BATTLE_SLIDE_ATTR}]`);
    if (today) today.scrollIntoView({ behavior: "smooth", block: "start" });
    else router.push("/battle");
  }

  return (
    <div ref={ref} className={`relative ${slideHeight} w-full flex-shrink-0 snap-start overflow-hidden bg-black`}>
      <BattleResultSequence
        views={views}
        isAuthenticated={isAuthenticated}
        height="100%"
        insetTop={`calc(${HEADER_HEIGHT} + 2.75rem)`}
        insetBottom="var(--bottom-nav-h)"
        onDone={next}
        doneLabel="Next battle"
      />
    </div>
  );
}
