"use client";

import { useEffect, useState } from "react";
import { BattleArena, type BattleStackNav } from "@/features/battles/battle-arena";
import { battleNeedsVote, type BattleView } from "@/lib/battles/load";
import { BATTLE_VOTED_EVENT, wasBattleVoted } from "@/lib/battles/seen";

/** A day's battles, one arena at a time: bars up top to jump between
 * them, and once you've voted (or it's your car) a button to the next one
 * still waiting on your vote. Opens on `startId`. */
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
  // Votes cast on this page since it loaded (the views are from before).
  const [votedNow, setVotedNow] = useState<ReadonlySet<string>>(() => new Set(views.filter((v) => wasBattleVoted(v.id)).map((v) => v.id)));
  useEffect(() => {
    const onVoted = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      setVotedNow((prev) => new Set(prev).add(id));
    };
    window.addEventListener(BATTLE_VOTED_EVENT, onVoted);
    return () => window.removeEventListener(BATTLE_VOTED_EVENT, onVoted);
  }, []);

  if (views.length === 0) return null;
  if (views.length === 1) {
    return <BattleArena view={views[0]} isAuthenticated={isAuthenticated} viewerUsername={viewerUsername} height={height} />;
  }

  const waiting = (v: BattleView) => isAuthenticated && battleNeedsVote(v) && !votedNow.has(v.id);
  // The next one still waiting on a vote, looking forward first.
  const order = [...views.slice(index + 1), ...views.slice(0, index)];
  const next = order.find(waiting);
  const nav: BattleStackNav = {
    index,
    total: views.length,
    done: views.map((v) => !waiting(v)),
    go: setIndex,
    next: next ? views.indexOf(next) : null,
  };
  // All of them stay mounted, only one showing, so a vote made in one is
  // still there when you come back to it.
  return (
    <>
      {views.map((v, i) => (
        <div key={v.id} hidden={i !== index}>
          <BattleArena
            view={v}
            isAuthenticated={isAuthenticated}
            viewerUsername={viewerUsername}
            height={height}
            stack={i === index ? nav : { ...nav, index: i }}
          />
        </div>
      ))}
    </>
  );
}
