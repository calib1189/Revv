"use client";

import { useState, useTransition } from "react";
import { deleteMeetupAction } from "@/features/meetups/actions";

export function DeleteMeetupButton({
  meetupId,
  onDeleted,
}: {
  meetupId: string;
  onDeleted: () => void;
}) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (isConfirming) {
    return (
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem]">
        <span className="text-danger">{error ?? "Delete this meet?"}</span>
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const result = await deleteMeetupAction(meetupId).catch(() => ({ error: "Couldn't delete it. Try again." }));
              if (result.error) {
                setError(result.error);
                return;
              }
              onDeleted();
            })
          }
          className="-my-2 py-2 font-semibold text-danger disabled:opacity-60"
        >
          {isPending ? "Deleting…" : error ? "Try again" : "Delete"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => {
            setIsConfirming(false);
            setError(null);
          }}
          className="-my-2 py-2 font-semibold text-muted"
        >
          Cancel
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setIsConfirming(true)}
      className="-my-2 py-2 text-[0.8125rem] font-semibold text-danger"
    >
      Delete
    </button>
  );
}
