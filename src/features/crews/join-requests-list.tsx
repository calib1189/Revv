"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "@/features/feed/avatar";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { UsersIcon } from "@/components/ui/icons";
import { approveJoinRequestAction, rejectJoinRequestAction } from "@/features/crews/actions";
import type { CrewMember } from "@/lib/db/crew-members";

export interface PendingRequestItem {
  member: CrewMember;
  username: string;
  avatarUrl: string | null;
}

export function JoinRequestsList({ crewId, requests }: { crewId: string; requests: PendingRequestItem[] }) {
  const [visibleIds, setVisibleIds] = useState(new Set(requests.map((r) => r.member.id)));
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function setVisible(id: string, visible: boolean) {
    setVisibleIds((prev) => {
      const next = new Set(prev);
      if (visible) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Hides the row at once and brings it back if the write fails (it
   * used to throw into the error screen with the row already gone). */
  function decide(id: string, run: () => Promise<void>, failure: string) {
    setError(null);
    setVisible(id, false);
    startTransition(async () => {
      try {
        await run();
      } catch {
        setVisible(id, true);
        setError(failure);
      }
    });
  }

  const visible = requests.filter((r) => visibleIds.has(r.member.id));

  const errorLine = error && (
    <p role="alert" className="mb-3 px-1 text-[0.8125rem] text-danger">
      {error}
    </p>
  );

  if (visible.length === 0) {
    return (
      <EmptyState
        card
        icon={<UsersIcon />}
        title="All caught up"
        body="New requests to join this crew show up here."
      />
    );
  }

  return (
    <>
    {errorLine}
    <div className="glass-raised elev-1 overflow-hidden rounded-[22px] [&>*+*]:before:absolute [&>*+*]:before:left-[4.5rem] [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-border [&>*+*]:before:content-['']">
      {visible.map(({ member, username, avatarUrl }) => (
        <div key={member.id} className="relative flex items-center gap-3 px-4 py-3">
          <Link href={`/u/${username}`} className="flex-shrink-0">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-11 w-11 text-sm" />
          </Link>
          <Link href={`/u/${username}`} className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">
            {username}
          </Link>
          <div className="flex flex-shrink-0 gap-2">
            <Button
              variant="primary"
              className="h-9 px-4 py-0 text-[0.8125rem] font-semibold"
              onClick={() =>
                decide(member.id, () => approveJoinRequestAction(member.id, crewId), `Couldn't approve @${username}. Try again.`)
              }
            >
              Approve
            </Button>
            <Button
              variant="secondary"
              className="h-9 px-4 py-0 text-[0.8125rem] font-semibold"
              onClick={() =>
                decide(member.id, () => rejectJoinRequestAction(member.id, crewId), `Couldn't reject @${username}. Try again.`)
              }
            >
              Reject
            </Button>
          </div>
        </div>
      ))}
    </div>
    </>
  );
}
