"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { reviewShareProofAction } from "@/features/admin/actions";
import {
  AdminButton,
  ErrorText,
  ReviewActions,
  ReviewCard,
  SubmittedLine,
  safeHttpUrl,
} from "@/features/admin/review-ui";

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

  const link = safeHttpUrl(data.link);

  return (
    <ReviewCard>
      {data.screenshotUrl && (
        <a href={data.screenshotUrl} target="_blank" rel="noreferrer" className="self-center sm:self-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- a screenshot of any shape, shown whole */}
          <img
            src={data.screenshotUrl}
            alt="Screenshot sent as proof"
            className="max-h-[28rem] w-auto rounded-[16px] bg-fill object-contain"
          />
        </a>
      )}

      <div className="flex flex-col gap-1.5">
        <SubmittedLine at={data.submittedAt} verb="Sent" />
        <p className="flex flex-wrap items-center gap-x-2 text-[0.9375rem]">
          <Link href={`/u/${data.username}`} target="_blank" className="font-semibold text-accent">
            @{data.username}
          </Link>
          {data.alreadyPaid && <span className="text-[0.8125rem] text-danger">Already got the Coins</span>}
        </p>
        {link ? (
          <a href={link} target="_blank" rel="noreferrer nofollow" className="break-all text-[0.875rem] text-accent">
            {data.link}
          </a>
        ) : (
          <p className="break-all text-[0.875rem] text-muted">{data.link ?? "No link given"}</p>
        )}
      </div>

      {error && <ErrorText>{error}</ErrorText>}

      <ReviewActions>
        <AdminButton tone="danger" disabled={isPending} onClick={() => handle("rejected")}>
          Reject
        </AdminButton>
        <AdminButton tone="approve" disabled={isPending} onClick={() => handle("approved")}>
          {isPending ? "Saving…" : "Approve"}
        </AdminButton>
      </ReviewActions>
    </ReviewCard>
  );
}
