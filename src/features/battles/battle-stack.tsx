"use client";

import { useEffect, useRef, useState } from "react";
import { BattleArena, type BattleStackNav } from "@/features/battles/battle-arena";
import { battleNeedsVote, type BattleView } from "@/lib/battles/load";
import { BATTLE_VOTED_EVENT, wasBattleVoted } from "@/lib/battles/seen";

/** How far a finger has to travel sideways to count as a swipe. */
const SWIPE_PX = 48;
/** How long a fresh vote shows ("Locked in", the scores) before moving on. */
const ADVANCE_MS = 1100;

/** A day's battles, one arena at a time. Swipe sideways or tap the bars
 * up top to move between them; a vote moves you on to the next one still
 * waiting on yours. Opens on `startId`. */
export function BattleStack({
  views,
  startId,
  isAuthenticated,
  viewerUsername,
  height,
}: {
  views: BattleView[];
  startId: string;
  isAuthenticated: boolean;
  viewerUsername: string | null;
  height: string;
}) {
  const [index, setIndex] = useState(() => Math.max(0, views.findIndex((v) => v.id === startId)));
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  // Votes cast on this page since it loaded (the views are from before).
  const [votedNow, setVotedNow] = useState<ReadonlySet<string>>(() => new Set(views.filter((v) => wasBattleVoted(v.id)).map((v) => v.id)));
  // The battle just voted in, to move on from once the vote has shown.
  const [advanceFrom, setAdvanceFrom] = useState<string | null>(null);

  useEffect(() => {
    const onVoted = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setVotedNow((prev) => new Set(prev).add(id));
      setAdvanceFrom(id);
    };
    window.addEventListener(BATTLE_VOTED_EVENT, onVoted);
    return () => window.removeEventListener(BATTLE_VOTED_EVENT, onVoted);
  }, []);

  const waiting = (v: BattleView) => isAuthenticated && battleNeedsVote(v) && !votedNow.has(v.id);
  // The next one still waiting on a vote, looking forward first.
  const order = [...views.slice(index + 1), ...views.slice(0, index)];
  const next = order.find(waiting);
  const nextIndex = next ? views.indexOf(next) : null;

  function go(i: number) {
    if (i < 0 || i >= views.length || i === index) return;
    setDir(i > index ? "next" : "prev");
    setIndex(i);
    setAdvanceFrom(null);
  }

  useEffect(() => {
    if (advanceFrom === null || views[index]?.id !== advanceFrom || nextIndex === null) return;
    const t = window.setTimeout(() => {
      setAdvanceFrom(null);
      setDir(nextIndex > index ? "next" : "prev");
      setIndex(nextIndex);
    }, ADVANCE_MS);
    return () => clearTimeout(t);
  }, [advanceFrom, index, nextIndex, views]);

  // Sideways swipes move between battles; a swipe that ends on a car
  // isn't also a vote for it.
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  if (views.length === 0) return null;
  if (views.length === 1) {
    return <BattleArena view={views[0]} isAuthenticated={isAuthenticated} viewerUsername={viewerUsername} height={height} />;
  }

  const nav: BattleStackNav = {
    index,
    total: views.length,
    done: views.map((v) => !waiting(v)),
    go,
    next: nextIndex,
  };
  return (
    <div
      className="relative overflow-hidden"
      style={{ touchAction: "pan-y" }}
      onPointerDown={(e) => {
        if (!e.isPrimary) return;
        start.current = { x: e.clientX, y: e.clientY };
        swiped.current = false;
      }}
      onPointerUp={(e) => {
        const s = start.current;
        start.current = null;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        swiped.current = true;
        go(index + (dx < 0 ? 1 : -1));
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
      onClickCapture={(e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      {/* All of them stay mounted, only one showing, so a vote made in one
          is still there when you come back to it. */}
      {views.map((v, i) => (
        <div
          key={v.id}
          hidden={i !== index}
          className={i === index && dir ? (dir === "next" ? "stack-in-next" : "stack-in-prev") : undefined}
        >
          <BattleArena
            view={v}
            isAuthenticated={isAuthenticated}
            viewerUsername={viewerUsername}
            height={height}
            stack={i === index ? nav : { ...nav, index: i }}
          />
        </div>
      ))}
    </div>
  );
}
