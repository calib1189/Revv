"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EyeIcon, GemIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { getMyMeetupsAction, type MeetupWithViewCount } from "@/features/meetups/actions";
import { MEETUP_TIERS, type MeetupTier } from "@/lib/db/meetups";
import { RANK_TEXT_COLORS } from "@/lib/rating/rank";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { formatDateTime } from "@/lib/format/date";

const TIER_METAL_COLORS: Record<MeetupTier, string> = {
  free: RANK_TEXT_COLORS.iron,
  standard: RANK_TEXT_COLORS.silver,
  promoted: RANK_TEXT_COLORS.gold,
  diamond: RANK_TEXT_COLORS.diamond,
};

const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting payment",
  pending_review: "In review",
  active: "Live",
  rejected: "Not approved",
};

function MeetupRow({ item }: { item: MeetupWithViewCount }) {
  const { meetup, viewCount } = item;
  const color = TIER_METAL_COLORS[meetup.tier];

  return (
    <div className="glass-raised elev-1 flex flex-col gap-3 rounded-[18px] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{meetup.title}</p>
          <p className="mt-0.5 text-xs text-muted">
            {STATUS_LABELS[meetup.status] ?? meetup.status} · {formatDateTime(meetup.starts_at)}
          </p>
        </div>
        <span
          className="flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide"
          style={{ backgroundColor: `${color}26`, color }}
        >
          <GemIcon className="h-2.5 w-2.5" />
          {MEETUP_TIERS[meetup.tier].label}
        </span>
      </div>

      {meetup.status === "active" && (
        <div className="flex items-center gap-4 border-t border-border pt-3 text-sm">
          <span className="flex items-center gap-1.5 text-foreground">
            <EyeIcon className="h-4 w-4 text-muted" />
            <span className="font-medium">{formatCompactNumber(viewCount)}</span>
            <span className="text-xs text-muted">views</span>
          </span>
          <Link href={`/discover/${meetup.id}`} className="ml-auto text-xs text-accent hover:underline">
            View listing
          </Link>
        </div>
      )}
    </div>
  );
}

/** "My meetups" — a host's own performance dashboard, so paying for
 * Gold/Diamond isn't a black box. Modal panel matching MyPromotionsPanel's
 * shape (features/shops/my-promotions-panel.tsx). */
export function MyMeetupsPanel({ onClose }: { onClose: () => void }) {
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "error" }
    | { status: "requires-auth" }
    | { status: "ready"; meetups: MeetupWithViewCount[] }
  >({ status: "loading" });

  useEffect(() => {
    let cancelled = false;
    getMyMeetupsAction()
      .then((response) => {
        if (cancelled) return;
        setState(
          response.requiresAuth
            ? { status: "requires-auth" }
            : { status: "ready", meetups: response.meetups },
        );
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Sheet open onClose={onClose} title="My meets">
      {state.status === "loading" && (
        <div className="flex justify-center py-12" aria-busy="true" aria-label="Loading">
          <Spinner className="h-5 w-5 text-muted" />
        </div>
      )}

      {state.status === "error" && (
        <p role="alert" className="py-12 text-center text-[0.875rem] text-muted">
          Couldn&apos;t load your meets. Close this and try again.
        </p>
      )}

      {state.status === "requires-auth" && (
        <div className="flex flex-col items-center gap-4 py-10 text-center">
          <p className="max-w-xs text-[0.875rem] text-muted">Log in to see how your meetups are performing.</p>
          <Link
            href="/login?next=/discover"
            className="pressable inline-flex h-11 items-center rounded-full bg-accent px-6 text-[0.9375rem] font-semibold text-accent-foreground"
          >
            Log in
          </Link>
        </div>
      )}

      {state.status === "ready" && state.meetups.length === 0 && (
        <p className="py-12 text-center text-[0.875rem] text-muted">You haven&apos;t posted a meetup yet.</p>
      )}

      {state.status === "ready" && state.meetups.length > 0 && (
        <div className="flex flex-col gap-3">
          {state.meetups.map((item) => (
            <MeetupRow key={item.meetup.id} item={item} />
          ))}
        </div>
      )}
    </Sheet>
  );
}
