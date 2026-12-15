import Link from "next/link";
import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listActiveCampaigns, AD_TIERS } from "@/lib/db/ad-campaigns";
import { listAllActiveShopPromotions, SHOP_PROMOTION_TIERS } from "@/lib/db/shop-promotions";
import { listUpcomingMeetups, MEETUP_TIERS } from "@/lib/db/meetups";
import { formatDateTime } from "@/lib/format/date";
import { EndAdCampaignButton } from "@/features/admin/end-ad-campaign-button";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { SectionTitle } from "@/components/ui/grouped-list";

function TierTag({ children }: { children: ReactNode }) {
  return (
    <span className="flex-shrink-0 rounded-full bg-foreground/[0.08] px-2 py-0.5 text-[0.6875rem] font-semibold text-muted">
      {children}
    </span>
  );
}

function Section({ title, count, empty, children }: { title: string; count: number; empty: string; children: ReactNode }) {
  return (
    <section className="mb-8 last:mb-0">
      <SectionTitle action={count > 0 ? String(count) : undefined}>{title}</SectionTitle>
      {count === 0 ? (
        <p className="glass-raised elev-1 rounded-[22px] px-4 py-3.5 text-[0.875rem] text-muted">{empty}</p>
      ) : (
        <ul className="glass-raised elev-1 overflow-hidden rounded-[22px] [&>li+li]:border-t [&>li+li]:border-border">
          {children}
        </ul>
      )}
    </section>
  );
}

/** Oversight of everything currently live and paid for — companion to
 * the review queues (which only show what's *waiting* on a decision).
 * Ads can be ended early from here (EndAdCampaignButton, behind a
 * confirm step); shop promotions and meetups stay read-only for now. */
export default async function AdminActivePage() {
  const supabase = await createClient();
  const [campaigns, shopPromotions, meetups] = await Promise.all([
    listActiveCampaigns(supabase),
    listAllActiveShopPromotions(supabase),
    listUpcomingMeetups(supabase),
  ]);

  const ownerIds = [
    ...new Set([
      ...campaigns.map((c) => c.advertiser_id),
      ...shopPromotions.map((p) => p.promoter_id),
      ...meetups.map((m) => m.host_id),
    ]),
  ];
  const profiles = ownerIds.length > 0 ? await getProfilesByIds(supabase, ownerIds) : [];
  const usernameById = new Map(profiles.map((p) => [p.id, p.username]));

  return (
    <PageShell width="2xl">
      <PageHeader title="Live now" description="Everything live and paid for: ads, promoted shops and meets." />

      <Section title="Ads" count={campaigns.length} empty="No ads live.">
        {campaigns.map((c) => (
          <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 truncate text-[0.9375rem] font-semibold">{c.headline}</p>
              <TierTag>{AD_TIERS[c.tier].label}</TierTag>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <p className="text-[0.8125rem] text-muted">
                @{usernameById.get(c.advertiser_id) ?? "unknown"}
                {c.ends_at ? ` · ends ${formatDateTime(c.ends_at)}` : ""}
              </p>
              <EndAdCampaignButton campaignId={c.id} />
            </div>
          </li>
        ))}
      </Section>

      <Section title="Promoted shops" count={shopPromotions.length} empty="No shops promoted.">
        {shopPromotions.map((p) => (
          <li key={p.id} className="px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 truncate text-[0.9375rem] font-semibold">{p.place_name}</p>
              <TierTag>{SHOP_PROMOTION_TIERS[p.tier].label}</TierTag>
            </div>
            <p className="mt-1 text-[0.8125rem] text-muted">
              {p.comped_by ? "Free, from " : ""}@{usernameById.get(p.promoter_id) ?? "unknown"}
              {p.ends_at ? ` · ends ${formatDateTime(p.ends_at)}` : ""}
            </p>
          </li>
        ))}
      </Section>

      <Section title="Meets" count={meetups.length} empty="No upcoming meets.">
        {meetups.map((m) => (
          <li key={m.id}>
            <Link href={`/discover/${m.id}`} className="block px-4 py-3.5 active:bg-foreground/[0.06]">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 truncate text-[0.9375rem] font-semibold">{m.title}</p>
                <TierTag>{MEETUP_TIERS[m.tier].label}</TierTag>
              </div>
              <p className="mt-1 text-[0.8125rem] text-muted">
                @{usernameById.get(m.host_id) ?? "unknown"} · {formatDateTime(m.starts_at)}
              </p>
            </Link>
          </li>
        ))}
      </Section>
    </PageShell>
  );
}
