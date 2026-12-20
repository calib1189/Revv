"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";
import { savePeerRatingReasonAction, submitPeerRatingAction } from "@/features/garage/peer-rating-actions";
import { Avatar } from "@/features/feed/avatar";
import { ReportButton } from "@/features/feed/report-button";
import { hapticTierUp } from "@/lib/haptics";
import { RATING_REASON_MAX } from "@/lib/validation/rating-reason";
import type { PeerRatingSummary } from "@/lib/db/peer-ratings";

const STAR_COLOR = "#f0cd6e";
const STARS = [1, 2, 3, 4, 5] as const;

function StarRow({
  value,
  size,
  onHover,
  onClick,
}: {
  value: number;
  size: "xs" | "sm" | "lg";
  onHover?: (star: number | null) => void;
  onClick?: (star: number) => void;
}) {
  const interactive = Boolean(onClick);
  const starClass = size === "lg" ? "h-9 w-9" : size === "sm" ? "h-4 w-4" : "h-3 w-3";

  const star = (n: number) => (
    <StarIcon
      className={`${starClass} transition-colors duration-150`}
      style={{
        color: n <= value ? STAR_COLOR : "color-mix(in srgb, var(--foreground) 14%, transparent)",
      }}
    />
  );

  // A display row is a picture of the stars (its number is said beside
  // it); only the rating row is buttons, each named and 44pt tall.
  if (!interactive) {
    return (
      <div className="flex gap-0.5" aria-hidden>
        {STARS.map((n) => (
          <span key={n}>{star(n)}</span>
        ))}
      </div>
    );
  }

  return (
    // Mouse only: on a phone a tap fires mouseenter but never mouseleave,
    // so the tapped star used to stay "hovered" and hide what was saved
    // (a failed save reverted the rating underneath it, invisibly).
    <div
      className="flex"
      role="group"
      aria-label="Rate this build"
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") onHover?.(null);
      }}
    >
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          aria-label={`${n} ${n === 1 ? "star" : "stars"}`}
          aria-pressed={n <= value}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") onHover?.(n);
          }}
          onClick={() => onClick?.(n)}
          className="cursor-pointer p-1 transition-transform duration-150 ease-[var(--ease-ios)] hover:scale-110 active:scale-90"
        >
          {star(n)}
        </button>
      ))}
    </div>
  );
}

/** A rating that came with a "why", ready to show. */
export interface RatingReasonView {
  /** The rating's id: what a report of the note points at. */
  id: string;
  raterId: string;
  username: string;
  avatarUrl: string | null;
  stars: number;
  reason: string;
}

const REASONS_SHOWN = 3;

/** What people said about their ratings, newest first: a few, then the
 * rest behind "Show all". */
function ReasonList({ reasons, viewerId }: { reasons: RatingReasonView[]; viewerId: string | null }) {
  const [all, setAll] = useState(false);
  if (reasons.length === 0) return null;
  const shown = all ? reasons : reasons.slice(0, REASONS_SHOWN);
  return (
    <div className="mt-4 border-t border-border pt-4">
      <p className="micro-label text-muted">Why people rated it</p>
      <ul className="mt-3 flex flex-col gap-3.5">
        {shown.map((r) => (
          <li key={r.raterId} className="flex gap-2.5">
            <Link href={`/u/${r.username}`} className="flex-shrink-0">
              <Avatar username={r.username} avatarUrl={r.avatarUrl} className="h-8 w-8 text-sm" />
            </Link>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Link href={`/u/${r.username}`} className="truncate text-[0.875rem] font-semibold">
                  @{r.username}
                </Link>
                <span className="flex-shrink-0" aria-label={`${r.stars} ${r.stars === 1 ? "star" : "stars"}`}>
                  <StarRow value={r.stars} size="xs" />
                </span>
              </div>
              <p className="mt-0.5 break-words text-[0.9375rem] leading-snug">{r.reason}</p>
              {viewerId && viewerId !== r.raterId && (
                <div className="mt-1 [&_button]:text-[0.75rem]">
                  <ReportButton targetType="rating_reason" targetId={r.id} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
      {reasons.length > REASONS_SHOWN && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="pressable -mb-2 mt-1 h-10 text-[0.8125rem] font-semibold text-accent"
        >
          {all ? "Show less" : `Show all ${reasons.length}`}
        </button>
      )}
    </div>
  );
}

/** Your own optional "why", under your stars: a box to write it in (it
 * opens by itself right after your first rating, and can be skipped), or
 * what you wrote, with a way to change it. */
function ReasonEditor({
  vehicleId,
  reason,
  editing,
  onEditing,
  onSaved,
}: {
  vehicleId: string;
  reason: string | null;
  editing: boolean;
  onEditing: (editing: boolean) => void;
  onSaved: (reason: string | null) => void;
}) {
  const [draft, setDraft] = useState(reason ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (!editing) {
    return reason ? (
      <div className="w-full rounded-[14px] bg-foreground/[0.05] px-3.5 py-2.5 text-left">
        <p className="break-words text-[0.9375rem] leading-snug">{reason}</p>
        <button
          type="button"
          onClick={() => {
            setDraft(reason);
            onEditing(true);
          }}
          className="pressable -mb-1.5 mt-0.5 h-8 text-[0.8125rem] font-semibold text-accent"
        >
          Edit
        </button>
      </div>
    ) : (
      <button type="button" onClick={() => onEditing(true)} className="pressable h-10 px-2 text-[0.875rem] font-semibold text-accent">
        Say why (optional)
      </button>
    );
  }

  const clearing = draft.trim() === "" && reason !== null;

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await savePeerRatingReasonAction(vehicleId, draft);
      if (result.error) {
        setError(result.error);
        return;
      }
      onSaved(result.reason);
      onEditing(false);
    });
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <label htmlFor={`why-${vehicleId}`} className="sr-only">
        Why this rating? (optional)
      </label>
      <textarea
        id={`why-${vehicleId}`}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={RATING_REASON_MAX}
        rows={3}
        placeholder="Why this rating? What stood out? (optional)"
        className="glass-inset w-full resize-none rounded-[14px] px-3.5 py-2.5 text-[1rem] leading-snug text-foreground outline-none placeholder:text-muted/60 transition-[box-shadow,border-color] focus:border-accent/70"
      />
      <div className="flex items-center gap-2">
        <span className="numeral flex-1 text-[0.75rem] text-muted">
          {draft.length}/{RATING_REASON_MAX}
        </span>
        <button
          type="button"
          onClick={() => {
            setDraft(reason ?? "");
            setError(null);
            onEditing(false);
          }}
          className="pressable h-9 rounded-full px-3.5 text-[0.875rem] font-semibold text-muted"
        >
          {reason ? "Cancel" : "Skip"}
        </button>
        <button
          type="button"
          onClick={save}
          disabled={isPending || (draft.trim() === "" && reason === null)}
          className="pressable h-9 rounded-full bg-accent px-4 text-[0.875rem] font-semibold text-accent-foreground disabled:opacity-50"
        >
          {isPending ? "Saving…" : clearing ? "Remove" : "Save"}
        </button>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** A community star rating — deliberately a different shape entirely
 * from the AI's SORZA Rating (1-5 stars in gold, not a 0-100 score in a
 * tier color), so the two are never visually confused. No AI involved,
 * no owner confirmation needed — a third party's direct opinion, the
 * same reasoning likes/comments don't need approval either. The
 * aggregate is computed at read time (see getPeerRatingSummary), never
 * stored. A rating can come with an optional "why" (0143), shown
 * under it for everyone. */
export function PeerRatingCard({
  vehicleId,
  summary,
  myInitialRating,
  myInitialReason = null,
  reasons = [],
  viewerId = null,
  canRate,
}: {
  vehicleId: string;
  summary: PeerRatingSummary;
  /** Null if this viewer hasn't rated yet, or isn't eligible to
   * (they're the owner, or logged out). */
  myInitialRating: number | null;
  /** Your "why" on that rating, if you gave one. */
  myInitialReason?: string | null;
  /** Ratings that came with a "why", newest first. */
  reasons?: RatingReasonView[];
  viewerId?: string | null;
  /** False for the owner (can't rate your own build) and for a
   * logged-out visitor — the card still renders for them, read-only. */
  canRate: boolean;
}) {
  const [myRating, setMyRating] = useState(myInitialRating);
  const [myReason, setMyReason] = useState(myInitialReason);
  const [editingReason, setEditingReason] = useState(false);
  const [hovered, setHovered] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleRate(stars: number) {
    const previous = myRating;
    setMyRating(stars);
    setError(null);
    startTransition(async () => {
      const result = await submitPeerRatingAction(vehicleId, stars);
      if (result.error) {
        setMyRating(previous);
        setError(result.error);
      } else {
        hapticTierUp();
        // Right after a first rating, offer the "why" (it can be skipped).
        if (previous === null && !myReason) setEditingReason(true);
      }
    });
  }

  const displayedValue = hovered ?? myRating ?? 0;
  // Your own "why" shows in your editor, not twice.
  const othersReasons = canRate && viewerId ? reasons.filter((r) => r.raterId !== viewerId) : reasons;

  return (
    <div className="glass-raised elev-1 rounded-[22px] p-5">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="micro-label text-muted">Community rating</p>
          {summary.count > 0 ? (
            <p className="mt-2 flex items-baseline gap-2">
              <span className="numeral text-[2.25rem] font-bold leading-none tracking-[-0.04em]">{summary.average!.toFixed(1)}</span>
              <span className="text-[0.8125rem] text-muted">
                {summary.count} {summary.count === 1 ? "rating" : "ratings"}
              </span>
            </p>
          ) : (
            <p className="mt-2 text-[1.0625rem] font-semibold">No ratings yet</p>
          )}
        </div>
        <StarRow value={Math.round(summary.average ?? 0)} size="sm" />
      </div>

      {canRate && (
        <div className="mt-4 flex flex-col items-center gap-2 border-t border-border pt-4">
          <p className="text-[0.8125rem] font-medium text-muted">
            {myRating ? "Your rating" : "Tap to rate"}
          </p>
          <StarRow value={displayedValue} size="lg" onHover={setHovered} onClick={handleRate} />
          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}
          {isPending && (
            <p role="status" className="text-xs text-muted">
              Saving…
            </p>
          )}
          {myRating !== null && !isPending && (
            <div className="mt-2 flex w-full justify-center">
              <ReasonEditor
                vehicleId={vehicleId}
                reason={myReason}
                editing={editingReason}
                onEditing={setEditingReason}
                onSaved={setMyReason}
              />
            </div>
          )}
        </div>
      )}

      <ReasonList reasons={othersReasons} viewerId={viewerId} />
    </div>
  );
}
