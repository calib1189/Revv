"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { setBusinessVerificationStatusAction } from "@/features/admin/actions";
import {
  AdminButton,
  ErrorText,
  ReviewActions,
  ReviewCard,
  SubmittedLine,
  SubmitterLine,
} from "@/features/admin/review-ui";

export interface BusinessVerificationRowData {
  businessProfileId: string;
  placeName: string;
  placeAddress: string | null;
  submittedAt: string;
  ownerUsername: string;
  ownerMemberSince: string | null;
  priorClaimCount: number;
  priorRejectedCount: number;
  proofPhotoUrl: string | null;
}

export function BusinessVerificationRow({ data }: { data: BusinessVerificationRowData }) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (resolved) return null;

  function handle(status: "approved" | "rejected") {
    setError(null);
    startTransition(async () => {
      try {
        await setBusinessVerificationStatusAction(data.businessProfileId, status);
        setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  return (
    <ReviewCard>
      <div className="relative aspect-square w-full max-w-xs self-center overflow-hidden rounded-[16px] bg-fill sm:self-start">
        {data.proofPhotoUrl ? (
          <Image src={data.proofPhotoUrl} alt="Proof photo" fill sizes="(min-width: 640px) 320px, 100vw" className="object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center text-[0.8125rem] text-muted">No proof photo</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <SubmittedLine at={data.submittedAt} id={data.businessProfileId} />
        <p className="text-[1.0625rem] font-semibold leading-snug">{data.placeName}</p>
        {data.placeAddress && <p className="text-[0.875rem] text-muted">{data.placeAddress}</p>}
      </div>

      <SubmitterLine
        username={data.ownerUsername}
        memberSince={data.ownerMemberSince}
        history={
          data.priorClaimCount === 0
            ? "First claim"
            : `${data.priorClaimCount} earlier claim${data.priorClaimCount === 1 ? "" : "s"}`
        }
        rejectedBefore={data.priorRejectedCount}
      />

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
