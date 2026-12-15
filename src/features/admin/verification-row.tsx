"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { setOwnershipVerificationStatusAction } from "@/features/admin/actions";
import {
  AdminButton,
  ErrorText,
  ReviewActions,
  ReviewCard,
  SubmittedLine,
  SubmitterLine,
} from "@/features/admin/review-ui";
import { PROOF_REQUEST_MESSAGE, REJECTION_REASON_MAX } from "@/lib/validation/rejection-reason";

export interface VerificationRowData {
  vehicleId: string;
  vehicleTitle: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  engine: string | null;
  drivetrain: string | null;
  color: string | null;
  mileage: number | null;
  description: string | null;
  submittedAt: string;
  ownerUsername: string;
  ownerMemberSince: string | null;
  /** Vehicles this owner has added before this one (not counting it). */
  priorVehicleCount: number;
  priorRejectedCount: number;
  photoUrl: string | null;
  /** Its saved SORZA score, or null if it hasn't been rated yet. */
  score: number | null;
  /** Set when this car was rejected before and came back with a new
   * photo: what the owner was told last time. */
  previousRejectionReason: string | null;
}

const SPEC_FIELDS: { label: string; get: (d: VerificationRowData) => string | number | null }[] = [
  { label: "Trim", get: (d) => d.trim },
  { label: "Engine", get: (d) => d.engine },
  { label: "Drivetrain", get: (d) => d.drivetrain },
  { label: "Color", get: (d) => d.color },
  { label: "Mileage", get: (d) => (d.mileage != null ? `${d.mileage.toLocaleString("en-US")} mi` : null) },
];

export function VerificationRow({ data }: { data: VerificationRowData }) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  // "Ask for proof" is a rejection with the proof request already written.
  const [askingProof, setAskingProof] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (resolved) return null;

  function handle(status: "approved" | "rejected") {
    setError(null);
    startTransition(async () => {
      try {
        const result = await setOwnershipVerificationStatusAction(
          data.vehicleId,
          status,
          status === "rejected" ? reason : null,
        );
        if (result.error) setError(result.error);
        else setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  const specs = SPEC_FIELDS.map((f) => ({ label: f.label, value: f.get(data) })).filter(
    (s): s is { label: string; value: string | number } => s.value != null && s.value !== "",
  );

  return (
    <ReviewCard>
      {/* Full-size photo, not a small crop: the review is judging
          whether this is a real car the person owns, which a thumbnail
          can't show. */}
      <div className="relative aspect-square w-full max-w-xs self-center overflow-hidden rounded-[16px] bg-fill sm:self-start">
        {data.photoUrl ? (
          <Image src={data.photoUrl} alt="" fill sizes="(min-width: 640px) 320px, 100vw" className="object-cover" />
        ) : (
          <p className="flex h-full items-center justify-center text-[0.8125rem] text-muted">No photo</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <SubmittedLine at={data.submittedAt} id={data.vehicleId} />
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-[1.0625rem] font-semibold leading-snug">{data.vehicleTitle || "Untitled vehicle"}</p>
          <span className="numeral flex-shrink-0 text-[0.8125rem] text-muted">
            {data.score != null ? data.score.toFixed(2) : "Not rated"}
          </span>
        </div>
        {specs.length > 0 && (
          <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[0.8125rem] text-muted">
            {specs.map((s) => (
              <span key={s.label}>
                {s.label} <span className="text-foreground">{s.value}</span>
              </span>
            ))}
          </p>
        )}
        {data.description && <p className="whitespace-pre-wrap text-[0.9375rem] text-muted">{data.description}</p>}
        <Link href={`/garage/${data.vehicleId}`} target="_blank" className="w-fit text-[0.875rem] font-semibold text-accent">
          Open the car page
        </Link>
      </div>

      <SubmitterLine
        username={data.ownerUsername}
        memberSince={data.ownerMemberSince}
        history={
          data.priorVehicleCount === 0
            ? "First car"
            : `${data.priorVehicleCount} earlier car${data.priorVehicleCount === 1 ? "" : "s"}`
        }
        rejectedBefore={data.priorRejectedCount}
      />

      {data.previousRejectionReason && (
        <p className="rounded-[14px] bg-foreground/[0.05] px-3.5 py-3 text-[0.8125rem] text-muted">
          Rejected before, now has a new photo. You told them: &ldquo;{data.previousRejectionReason}&rdquo;
        </p>
      )}

      {rejecting ? (
        <div className="flex flex-col gap-2 border-t border-border pt-3">
          <label htmlFor={`reject-${data.vehicleId}`} className="text-[0.9375rem] font-semibold">
            {askingProof ? "Ask them to prove it's theirs" : <>Why isn&apos;t it approved?</>}
          </label>
          <textarea
            id={`reject-${data.vehicleId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={REJECTION_REASON_MAX}
            rows={3}
            autoFocus
            placeholder="e.g. This photo looks like it's from Google. Upload a photo you took of your car."
            className="glass-inset w-full rounded-[14px] px-3.5 py-2.5 text-[0.9375rem] outline-none focus:ring-2 focus:ring-accent/30"
          />
          <p className="text-[0.8125rem] text-muted">
            @{data.ownerUsername} gets this as a notification and sees it on their car page. A new cover photo sends
            the car back here.
          </p>
          {error && <ErrorText>{error}</ErrorText>}
          <div className="flex flex-wrap justify-end gap-2">
            <AdminButton
              tone="quiet"
              disabled={isPending}
              onClick={() => {
                setRejecting(false);
                setAskingProof(false);
                setReason("");
                setError(null);
              }}
            >
              Cancel
            </AdminButton>
            <AdminButton tone="danger" disabled={isPending} onClick={() => handle("rejected")}>
              {isPending
                ? "Sending…"
                : askingProof
                  ? "Send proof request"
                  : reason.trim()
                    ? "Reject and send"
                    : "Reject without a message"}
            </AdminButton>
          </div>
        </div>
      ) : (
        <>
          {error && <ErrorText>{error}</ErrorText>}
          <ReviewActions>
            <AdminButton
              tone="danger"
              disabled={isPending}
              onClick={() => {
                setReason("");
                setAskingProof(false);
                setRejecting(true);
              }}
            >
              Reject
            </AdminButton>
            <AdminButton
              tone="neutral"
              disabled={isPending}
              onClick={() => {
                setReason(PROOF_REQUEST_MESSAGE);
                setAskingProof(true);
                setRejecting(true);
              }}
            >
              Ask for proof
            </AdminButton>
            <AdminButton tone="approve" disabled={isPending} onClick={() => handle("approved")}>
              {isPending ? "Saving…" : "Approve"}
            </AdminButton>
          </ReviewActions>
        </>
      )}
    </ReviewCard>
  );
}
