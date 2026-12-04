"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { reviewShareProofAction } from "@/features/admin/actions";
import { formatDateTime } from "@/lib/format/date";

export interface ShareProofRowData {
  id: string;
  submittedAt: string;
  username: string;
  screenshotUrl: string | null;
  link: string | null;
  /** Already had the bonus (an earlier proof was approved). */
  alreadyPaid: boolean;
}

export function ShareProofRow({ data }: { data: ShareProofRowData }) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (resolved) return null;

  function handle(status: "approved" | "rejected") {
    setError(null);
    startTransition(async () => {
      try {
        await reviewShareProofAction(data.id, status);
        setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-border p-4">
      {data.screenshotUrl && (
        <a href={data.screenshotUrl} target="_blank" rel="noreferrer" className="self-center sm:self-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- a screenshot of any shape, shown whole */}
          <img src={data.screenshotUrl} alt="Screenshot sent as proof" className="max-h-[28rem] w-auto rounded-xl bg-surface-raised object-contain" />
        </a>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <Link href={`/u/${data.username}`} target="_blank" className="text-accent hover:underline">
          @{data.username}
        </Link>
        <span>Sent {formatDateTime(data.submittedAt)}</span>
        {data.alreadyPaid && <span className="text-danger">Already got the points</span>}
      </div>

      {data.link ? (
        <a href={data.link} target="_blank" rel="noreferrer nofollow" className="break-all text-sm text-accent hover:underline">
          {data.link}
        </a>
      ) : (
        <p className="text-sm text-muted">No link given</p>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <div className="flex justify-end gap-3 border-t border-border pt-3">
        <button
          type="button"
          disabled={isPending}
          onClick={() => handle("approved")}
          className="text-sm font-medium text-success hover:underline disabled:opacity-60"
        >
          Approve
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => handle("rejected")}
          className="text-sm text-danger hover:underline disabled:opacity-60"
        >
          Reject
        </button>
      </div>
    </li>
  );
}
