"use client";

import { useRouter } from "next/navigation";
import { BattleResultReveal } from "@/features/battles/battle-result-reveal";
import type { BattleView } from "@/lib/battles/load";

/** A finished battle on its own page: its full result reveal, played
 * again whenever it's opened, with the way back to the other results
 * and on to today's battles. */
export function BattleResultPage({
  view,
  isAuthenticated,
  height,
}: {
  view: BattleView;
  isAuthenticated: boolean;
  height: string;
}) {
  const router = useRouter();
  return (
    <div className="mx-auto w-full max-w-xl">
      <BattleResultReveal
        view={view}
        isAuthenticated={isAuthenticated}
        height={height}
        onNext={() => router.push("/battle")}
        nextLabel="Today's battles"
      />
    </div>
  );
}
