"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  dismissReportAction,
  removeReportedContentAction,
} from "@/features/admin/actions";
import { BanUserButton } from "@/features/admin/ban-user-button";
import { AdminButton, ErrorText, ReviewCard } from "@/features/admin/review-ui";
import { relativeTime } from "@/lib/format/relative-time";
import type { Report } from "@/lib/db/reports";

const REMOVABLE: ReadonlySet<Report["target_type"]> = new Set([
  "post",
  "comment",
  "vehicle",
  "shop_review",
  "daily_submission",
  "rating_reason",
]);

function targetHref(report: Report): string | null {
  if (report.target_type === "post") return `/p/${report.target_id}`;
  if (report.target_type === "vehicle") return `/garage/${report.target_id}`;
  return null;
}

export function ReportRow({
  report,
  reporterUsername,
  authorId,
  contextHref,
  preview,
}: {
  report: Report;
  reporterUsername: string;
  /** Where the reported thing lives, when the report itself can't say
   * (a shop review lives on its shop's page). */
  contextHref?: string | null;
  /** A short quote of the reported text, for content with no page of its own. */
  preview?: string | null;
  /** Whoever authored/owns the reported thing — null if it was already
   * deleted before this report was reviewed. */
  authorId: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [resolved, setResolved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const href = contextHref ?? targetHref(report);

  if (resolved) return null;

  function run(action: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try {
        await action();
        setResolved(true);
      } catch {
        setError("Couldn't save that. Try again.");
      }
    });
  }

  return (
    <ReviewCard>
      <div className="flex flex-col gap-1">
        <p className="text-[0.9375rem] font-semibold">
          <span className="capitalize">{report.target_type.replaceAll("_", " ")}</span>
          <span className="font-normal text-muted"> reported for </span>
          {report.reason}
        </p>
        {preview && <p className="line-clamp-3 text-[0.875rem] text-muted">&ldquo;{preview}&rdquo;</p>}
        <p className="text-[0.8125rem] text-muted" suppressHydrationWarning>
          By @{reporterUsername} · {relativeTime(report.created_at)}
        </p>
        {href && (
          <Link href={href} target="_blank" className="w-fit text-[0.875rem] font-semibold text-accent">
            View it
          </Link>
        )}
      </div>

      {error && <ErrorText>{error}</ErrorText>}

      <div className="flex flex-wrap items-start justify-end gap-2 border-t border-border pt-3">
        {authorId && <BanUserButton userId={authorId} />}
        <AdminButton tone="quiet" disabled={isPending} onClick={() => run(() => dismissReportAction(report.id))}>
          Dismiss
        </AdminButton>
        {REMOVABLE.has(report.target_type) && (
          <AdminButton
            tone="danger"
            disabled={isPending}
            onClick={() => run(() => removeReportedContentAction(report.id, report.target_type, report.target_id))}
          >
            {report.target_type === "vehicle"
              ? "Remove car"
              : report.target_type === "rating_reason"
                ? "Remove note"
                : "Remove"}
          </AdminButton>
        )}
      </div>
    </ReviewCard>
  );
}
