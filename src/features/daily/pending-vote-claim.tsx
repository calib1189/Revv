"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { claimPendingVoteAction } from "@/features/daily/actions";
import { Sheet } from "@/components/ui/sheet";
import { Button, buttonClassName } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";

/** Rendered by the root layout only when a signed-in member still has a
 * vote they tapped on a vote link before signing up. Casts it once, then
 * tells them it's in and points them at entering their own car. */
export function PendingVoteClaim() {
  const [claimed, setClaimed] = useState<{ username: string; prize: string | null; deadline: string } | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    claimPendingVoteAction()
      .then((result) => {
        if (result.username) setClaimed({ username: result.username, prize: result.prize ?? null, deadline: result.deadline ?? "midnight" });
      })
      .catch(() => undefined);
  }, []);

  return (
    <Sheet open={claimed !== null} onClose={() => setClaimed(null)} title="Vote counted">
      {claimed && (
        <div className="flex flex-col items-center gap-3 pb-2 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-white">
            <CheckIcon className="h-7 w-7" />
          </span>
          <h3 className="text-[1.375rem] font-bold tracking-[-0.02em]">Your vote for @{claimed.username} is in</h3>
          <p className="text-[0.9375rem] leading-snug text-muted">
            {claimed.prize
              ? `Now put your own car in. Most votes by ${claimed.deadline} takes ${claimed.prize}.`
              : "Now put your own car in today's Sorza Daily."}
          </p>
          <Link
            href="/daily"
            onClick={() => setClaimed(null)}
            className={buttonClassName("primary", "mt-2 h-12 w-full text-[1rem] font-semibold")}
          >
            Enter my car
          </Link>
          <Button variant="ghost" onClick={() => setClaimed(null)} className="h-11 w-full text-[0.9375rem] text-muted">
            Later
          </Button>
        </div>
      )}
    </Sheet>
  );
}
