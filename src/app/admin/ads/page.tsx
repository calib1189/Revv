import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listPendingReviewCampaigns, listCampaignsByAdvertiser, AD_TIERS } from "@/lib/db/ad-campaigns";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { AdCampaignRow, type AdCampaignRowData } from "@/features/admin/ad-campaign-row";
import { ReviewList } from "@/features/admin/review-ui";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { GemIcon } from "@/components/ui/icons";

export default async function AdminAdsPage() {
  const supabase = await createClient();
  const campaigns = await listPendingReviewCampaigns(supabase);
  const advertisers = await Promise.all(
    campaigns.map((c) => getProfileByUserId(supabase, c.advertiser_id)),
  );
  const advertiserById = new Map(advertisers.filter(Boolean).map((p) => [p!.id, p!]));

  // Prior campaign history per advertiser — a first-time advertiser vs.
  // someone with a string of rejected campaigns is exactly the kind of
  // signal a reviewer needs to judge risk, not just this one submission
  // in isolation. Deduped so an advertiser with multiple pending
  // campaigns in this batch only gets looked up once.
  const uniqueAdvertiserIds = [...new Set(campaigns.map((c) => c.advertiser_id))];
  const historyByAdvertiserId = new Map(
    await Promise.all(
      uniqueAdvertiserIds.map(async (id) => {
        const past = await listCampaignsByAdvertiser(supabase, id);
        return [
          id,
          {
            total: past.length,
            rejected: past.filter((c) => c.status === "rejected").length,
          },
        ] as const;
      }),
    ),
  );

  const media = await getMediaByIds(supabase, campaigns.map((c) => c.media_id));
  const photoUrlByMediaId = new Map(
    media.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );

  const rows: AdCampaignRowData[] = campaigns.map((campaign) => {
    const advertiser = advertiserById.get(campaign.advertiser_id);
    const history = historyByAdvertiserId.get(campaign.advertiser_id);
    return {
      campaignId: campaign.id,
      headline: campaign.headline,
      caption: campaign.caption,
      destinationUrl: campaign.destination_url,
      advertiserUsername: advertiser?.username ?? "unknown",
      advertiserMemberSince: advertiser?.created_at ?? null,
      priorCampaignCount: (history?.total ?? 1) - 1,
      priorRejectedCount: history?.rejected ?? 0,
      tierLabel: AD_TIERS[campaign.tier].label,
      durationDays: AD_TIERS[campaign.tier].durationDays,
      priceCents: campaign.price_cents,
      submittedAt: campaign.created_at,
      photoUrl: photoUrlByMediaId.get(campaign.media_id) ?? null,
    };
  });

  return (
    <PageShell width="2xl">
      <PageHeader
        title="Ads"
        description="Paid and waiting on you. Approving puts it in the feed right away, labeled Sponsored, for its paid run starting now."
      />

      {rows.length === 0 ? (
        <EmptyState card icon={<GemIcon />} title="All caught up" body="No ads waiting on review." />
      ) : (
        <ReviewList>
          {rows.map((row) => (
            <AdCampaignRow key={row.campaignId} data={row} />
          ))}
        </ReviewList>
      )}
    </PageShell>
  );
}
