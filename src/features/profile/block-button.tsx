"use client";

import { useState, useTransition } from "react";
import { toggleBlockAction } from "@/features/profile/actions";

export function BlockButton({
  targetUserId,
  targetUsername,
  initialIsBlocking,
}: {
  targetUserId: string;
  targetUsername: string;
  initialIsBlocking: boolean;
}) {
  const [blocking, setBlocking] = useState(initialIsBlocking);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleClick() {
    const was = blocking;
    setBlocking(!was);
    setError(null);
    startTransition(async () => {
      try {
        await toggleBlockAction(targetUserId, targetUsername, was);
      } catch {
        // A failed write used to throw into the page's error screen and
        // leave the label saying it had worked.
        setBlocking(was);
        setError(was ? "Couldn't unblock. Try again." : "Couldn't block. Try again.");
      }
    });
  }

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleClick}
        disabled={isPending}
        className="flex min-h-11 w-full items-center text-left text-sm text-muted transition-colors hover:text-danger disabled:opacity-60"
      >
        {blocking ? "Unblock" : "Block"}
      </button>
      {error && (
        <p role="alert" className="pb-1 text-[0.8125rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
