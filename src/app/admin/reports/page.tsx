import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listOpenReports, type Report } from "@/lib/db/reports";
import { getPostById } from "@/lib/db/posts";
import { getCommentById } from "@/lib/db/comments";
import { getVehicleById } from "@/lib/db/vehicles";
import { getShopReviewById } from "@/lib/db/shop-reviews";
import { getDailySubmissionById } from "@/lib/db/daily";
import { getPeerRatingById } from "@/lib/db/peer-ratings";
import { ReportRow } from "@/features/admin/report-row";
import { ReviewList } from "@/features/admin/review-ui";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FlagIcon } from "@/components/ui/icons";

/** Resolves whoever actually authored/owns the reported thing — the
 * target_id itself for a 'profile' report, otherwise the author_id/
 * owner_id of the post/comment/vehicle it points at. Null only if the
 * content was already deleted before this report was reviewed. */
async function resolveAuthorId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  report: Report,
): Promise<string | null> {
  if (report.target_type === "profile") return report.target_id;
  if (report.target_type === "post") {
    return (await getPostById(supabase, report.target_id))?.author_id ?? null;
  }
  if (report.target_type === "comment") {
    return (await getCommentById(supabase, report.target_id))?.author_id ?? null;
  }
  if (report.target_type === "shop_review") {
    return (await getShopReviewById(supabase, report.target_id).catch(() => null))?.author_id ?? null;
  }
  if (report.target_type === "daily_submission") {
    return (await getDailySubmissionById(supabase, report.target_id).catch(() => null))?.user_id ?? null;
  }
  if (report.target_type === "rating_reason") {
    return (await getPeerRatingById(supabase, report.target_id).catch(() => null))?.raterId ?? null;
  }
  return (await getVehicleById(supabase, report.target_id))?.owner_id ?? null;
}

/** A shop review has no page of its own: link to its shop and quote it. */
async function resolveShopReviewContext(
  supabase: Awaited<ReturnType<typeof createClient>>,
  report: Report,
): Promise<{ href: string | null; preview: string | null }> {
  if (report.target_type === "daily_submission") {
    const entry = await getDailySubmissionById(supabase, report.target_id).catch(() => null);
    return { href: entry ? "/daily" : null, preview: entry?.caption ?? (entry ? "Sorza Daily entry (photo)" : null) };
  }
  if (report.target_type === "rating_reason") {
    const rating = await getPeerRatingById(supabase, report.target_id).catch(() => null);
    if (!rating) return { href: null, preview: null };
    return {
      href: `/garage/${rating.vehicleId}`,
      preview: `${rating.stars}/5 rating note · ${rating.reason ?? "(note already removed)"}`,
    };
  }
  if (report.target_type !== "shop_review") return { href: null, preview: null };
  const review = await getShopReviewById(supabase, report.target_id).catch(() => null);
  if (!review) return { href: null, preview: null };
  return {
    href: `/discover/shop/${encodeURIComponent(review.place_id)}`,
    preview: `${review.rating}/5${review.body ? ` · ${review.body}` : ""}`,
  };
}

export default async function AdminReportsPage() {
  const supabase = await createClient();
  const reports = await listOpenReports(supabase);
  const reporterIds = [...new Set(reports.map((r) => r.reporter_id))];
  const reporters = await Promise.all(
    reporterIds.map((id) => getProfileByUserId(supabase, id)),
  );
  const usernameById = new Map(
    reporters.filter(Boolean).map((p) => [p!.id, p!.username]),
  );

  const authorIds = await Promise.all(reports.map((r) => resolveAuthorId(supabase, r)));
  const authorIdByReportId = new Map(reports.map((r, i) => [r.id, authorIds[i]]));
  const contexts = await Promise.all(reports.map((r) => resolveShopReviewContext(supabase, r)));
  const contextByReportId = new Map(reports.map((r, i) => [r.id, contexts[i]]));

  return (
    <PageShell width="2xl">
      <PageHeader title="Reports" description="Remove what breaks the rules, dismiss what doesn't. Banning stops an account from posting or commenting." />

      {reports.length === 0 ? (
        <EmptyState card icon={<FlagIcon />} title="All caught up" body="No open reports." />
      ) : (
        <ReviewList>
          {reports.map((report) => (
            <ReportRow
              key={report.id}
              report={report}
              reporterUsername={usernameById.get(report.reporter_id) ?? "unknown"}
              authorId={authorIdByReportId.get(report.id) ?? null}
              contextHref={contextByReportId.get(report.id)?.href}
              preview={contextByReportId.get(report.id)?.preview}
            />
          ))}
        </ReviewList>
      )}
    </PageShell>
  );
}
