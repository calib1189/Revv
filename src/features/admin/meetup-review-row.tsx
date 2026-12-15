"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { approveMeetupAction, rejectMeetupAction } from "@/features/meetups/actions";
import { formatDateTime } from "@/lib/format/date";
import {
  AdminButton,
  ErrorText,
  InfoBlock,
  ReviewActions,
  ReviewCard,
  SubmittedLine,
  SubmitterLine,
  safeHttpUrl,
} from "@/features/admin/review-ui";

export interface MeetupReviewRowData {
  meetupId: string;
  title: string;
  description: string | null;
  locationName: string;
  startsAt: string;
  hostUsername: string;
  hostMemberSince: string | null;
  priorMeetupCount: number;
  priorRejectedCount: number;
  tierLabel: string;
  priceCents: number;
  submittedAt: string;
  photoUrls: string[];
  /** "Every Saturday", when it repeats. */
  repeatText: string | null;
  /** Set when a member shared someone else's meet: where they saw it. */
  sharedSourceUrl: string | null;
}

export function MeetupReviewRow({ data }: { data: MeetupReviewRowData }) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (resolved) return null;

  function handle(action: "approve" | "reject") {
    setError(null);
    startTransition(async () => {
      try {
        if (action === "approve") await approveMeetupAction(data.meetupId);
        else await rejectMeetupAction(data.meetupId);
        setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  const source = safeHttpUrl(data.sharedSourceUrl);

  return (
    <ReviewCard>
      {data.photoUrls.length > 0 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
          {data.photoUrls.map((url) => (
            <div key={url} className="relative h-32 w-32 flex-shrink-0 overflow-hidden rounded-[14px] bg-fill">
              <Image src={url} alt="" fill sizes="128px" className="object-cover" />
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <SubmittedLine at={data.submittedAt} id={data.meetupId} />
        <p className="text-[1.0625rem] font-semibold leading-snug">{data.title}</p>
        {data.description && <p className="whitespace-pre-wrap text-[0.9375rem] text-muted">{data.description}</p>}
      </div>

      <InfoBlock label="When and where">
        <p className="font-semibold">{formatDateTime(data.startsAt)}</p>
        {data.repeatText && <p className="text-accent">{data.repeatText}</p>}
        <p className="truncate text-muted">{data.locationName}</p>
      </InfoBlock>

      {data.sharedSourceUrl && (
        <InfoBlock label="Shared by a member, not the host">
          {source ? (
            <a href={source} target="_blank" rel="noopener noreferrer" className="block truncate text-accent">
              {data.sharedSourceUrl}
            </a>
          ) : (
            <p className="break-all text-danger">{data.sharedSourceUrl}</p>
          )}
          <p className="mt-1 text-[0.8125rem] text-muted">Check the post matches the date, time and place.</p>
        </InfoBlock>
      )}

      <SubmitterLine
        username={data.hostUsername}
        memberSince={data.hostMemberSince}
        history={
          data.priorMeetupCount === 0
            ? "First meet"
            : `${data.priorMeetupCount} earlier meet${data.priorMeetupCount === 1 ? "" : "s"}`
        }
        rejectedBefore={data.priorRejectedCount}
      />

      {error && <ErrorText>{error}</ErrorText>}

      <ReviewActions note={`${data.tierLabel} · $${(data.priceCents / 100).toFixed(0)}`}>
        <AdminButton tone="danger" disabled={isPending} onClick={() => handle("reject")}>
          Reject
        </AdminButton>
        <AdminButton tone="approve" disabled={isPending} onClick={() => handle("approve")}>
          {isPending ? "Saving…" : "Approve"}
        </AdminButton>
      </ReviewActions>
    </ReviewCard>
  );
}
