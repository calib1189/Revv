"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { approveAdCampaignAction, rejectAdCampaignAction } from "@/features/ads/actions";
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

export interface AdCampaignRowData {
  campaignId: string;
  headline: string;
  caption: string | null;
  destinationUrl: string;
  advertiserUsername: string;
  /** Null if the advertiser's profile somehow can't be found — shows a
   * "not found" flag rather than hiding the field, since a missing
   * advertiser record on a paid submission is itself worth a reviewer's
   * attention. */
  advertiserMemberSince: string | null;
  /** Campaigns this advertiser has submitted before this one (not
   * counting it) — a first submission vs. a long history changes how
   * much to trust it at a glance. */
  priorCampaignCount: number;
  priorRejectedCount: number;
  tierLabel: string;
  durationDays: number;
  priceCents: number;
  submittedAt: string;
  photoUrl: string | null;
}

export function AdCampaignRow({ data }: { data: AdCampaignRowData }) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (resolved) return null;

  function handle(action: "approve" | "reject") {
    setError(null);
    startTransition(async () => {
      try {
        if (action === "approve") await approveAdCampaignAction(data.campaignId);
        else await rejectAdCampaignAction(data.campaignId);
        setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  const link = safeHttpUrl(data.destinationUrl);
  const hostname = link ? new URL(link).hostname : null;

  return (
    <ReviewCard>
      {/* Full width, the size an ad actually renders in the feed, rather
          than a small crop a reviewer can't judge content from. */}
      <div className="relative aspect-video overflow-hidden rounded-[16px] bg-fill">
        {data.photoUrl && (
          <Image src={data.photoUrl} alt="" fill sizes="(min-width: 640px) 600px, 100vw" className="object-cover" />
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <SubmittedLine at={data.submittedAt} id={data.campaignId} />
        <p className="text-[1.0625rem] font-semibold leading-snug">{data.headline}</p>
        {data.caption && <p className="whitespace-pre-wrap text-[0.9375rem] text-muted">{data.caption}</p>}
      </div>

      <InfoBlock label="Links to">
        <p className="truncate font-semibold">{hostname ?? "Not a web link"}</p>
        {link ? (
          <a href={link} target="_blank" rel="noreferrer noopener" className="block truncate text-[0.8125rem] text-accent">
            {data.destinationUrl}
          </a>
        ) : (
          <p className="break-all text-[0.8125rem] text-danger">{data.destinationUrl}</p>
        )}
      </InfoBlock>

      <SubmitterLine
        username={data.advertiserUsername}
        memberSince={data.advertiserMemberSince}
        history={
          data.priorCampaignCount === 0
            ? "First ad"
            : `${data.priorCampaignCount} earlier ad${data.priorCampaignCount === 1 ? "" : "s"}`
        }
        rejectedBefore={data.priorRejectedCount}
      />

      {error && <ErrorText>{error}</ErrorText>}

      <ReviewActions
        note={`${data.tierLabel} · ${data.durationDays} days · $${(data.priceCents / 100).toFixed(0)}`}
      >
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
