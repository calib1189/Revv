"use client";

import { useState, useTransition } from "react";
import { AdminButton, ErrorText } from "@/features/admin/review-ui";

/** A destructive admin action behind a second tap (ban, end an ad,
 * delete a part): the button turns into a short question with Confirm
 * and Cancel. Shows what went wrong instead of failing silently, and
 * `doneLabel` once it went through. */
export function ConfirmAction({
  label,
  prompt,
  confirmLabel = "Confirm",
  pendingLabel = "Saving…",
  doneLabel,
  onConfirm,
  onDone,
}: {
  label: string;
  prompt: string;
  confirmLabel?: string;
  pendingLabel?: string;
  doneLabel?: string;
  onConfirm: () => Promise<unknown>;
  onDone?: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (done && doneLabel) {
    return <span className="inline-flex min-h-11 items-center text-[0.875rem] text-muted">{doneLabel}</span>;
  }

  if (!confirming) {
    return (
      <AdminButton tone="danger" onClick={() => setConfirming(true)}>
        {label}
      </AdminButton>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <span className="text-[0.875rem] text-danger">{prompt}</span>
        <AdminButton
          tone="danger"
          disabled={isPending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              try {
                await onConfirm();
                setDone(true);
                setConfirming(false);
                onDone?.();
              } catch {
                setError("That didn't go through. Try again.");
              }
            });
          }}
        >
          {isPending ? pendingLabel : confirmLabel}
        </AdminButton>
        <AdminButton
          tone="quiet"
          disabled={isPending}
          onClick={() => {
            setConfirming(false);
            setError(null);
          }}
        >
          Cancel
        </AdminButton>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
