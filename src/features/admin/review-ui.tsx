import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import { formatDateTime } from "@/lib/format/date";

/* The pieces every admin review queue is built from, so Reports, New
 * cars, Business claims, Share proofs, Ads and Meets all read the same:
 * one raised card per item, a quiet line about who sent it, and the
 * decision buttons together at the bottom, each a full 44px target. */

type Tone = "approve" | "danger" | "neutral" | "quiet";

const TONE: Record<Tone, string> = {
  approve: "bg-success/15 text-success",
  danger: "bg-danger/12 text-danger",
  neutral: "bg-foreground/[0.08] text-foreground",
  quiet: "text-muted",
};

export function AdminButton({
  tone = "neutral",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type={type}
      className={`pressable inline-flex min-h-11 items-center justify-center rounded-full px-4 text-[0.875rem] font-semibold transition-opacity disabled:opacity-50 ${TONE[tone]} ${className}`}
      {...props}
    />
  );
}

export function ReviewCard({ children }: { children: ReactNode }) {
  return <li className="glass-raised elev-1 flex flex-col gap-4 rounded-[22px] p-4">{children}</li>;
}

export function ReviewList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-4">{children}</ul>;
}

/** The decision row: an optional note on the left (tier, price), the
 * buttons on the right, wrapping under it on a narrow phone. */
export function ReviewActions({ note, children }: { note?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-3">
      {note ? <p className="text-[0.8125rem] text-muted">{note}</p> : <span />}
      <div className="ml-auto flex flex-wrap justify-end gap-2">{children}</div>
    </div>
  );
}

/** Who sent it and how they've done before: what a reviewer needs to
 * judge risk at a glance. */
export function SubmitterLine({
  username,
  memberSince,
  history,
  rejectedBefore,
}: {
  username: string;
  memberSince: string | null;
  history: string;
  rejectedBefore: number;
}) {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.8125rem] text-muted">
      <Link href={`/u/${username}`} target="_blank" className="font-semibold text-accent">
        @{username}
      </Link>
      <span aria-hidden>·</span>
      <span>Member since {memberSince ? formatDateTime(memberSince) : "unknown"}</span>
      <span aria-hidden>·</span>
      <span>{history}</span>
      {rejectedBefore > 0 && <span className="text-danger">· {rejectedBefore} rejected before</span>}
    </p>
  );
}

/** "Submitted …" with the item's id, small, for looking it up later. */
export function SubmittedLine({ at, id, verb = "Submitted" }: { at: string; id?: string; verb?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[0.75rem] text-muted">
      <span>
        {verb} {formatDateTime(at)}
      </span>
      {id && <span className="font-mono text-[0.6875rem] text-muted/70">{id}</span>}
    </div>
  );
}

/** A labelled inset block (links to, when and where). */
export function InfoBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-[14px] bg-foreground/[0.05] px-3.5 py-3 text-[0.875rem]">
      <p className="text-[0.75rem] font-medium text-muted">{label}</p>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-[0.8125rem] text-danger">
      {children}
    </p>
  );
}

/** Only http(s) links are rendered as links. Whatever a member typed is
 * checked when it's saved, but an admin is the one tapping it here, so
 * anything else is shown as text. */
export function safeHttpUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}
