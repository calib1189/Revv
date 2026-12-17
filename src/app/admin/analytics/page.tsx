import { createClient } from "@/lib/supabase/server";
import { getPlatformTotals, getActiveUserCounts, getEventCounts } from "@/lib/analytics/queries";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { SectionTitle } from "@/components/ui/grouped-list";
import { EmptyState } from "@/components/ui/empty-state";
import { SpeedIcon } from "@/components/ui/icons";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass-raised elev-1 rounded-[18px] px-3 py-3.5">
      <p className="numeral text-[1.375rem] leading-none">{formatCompactNumber(value)}</p>
      <p className="mt-1.5 text-[0.75rem] text-muted">{label}</p>
    </div>
  );
}

export default async function AdminAnalyticsPage() {
  const supabase = await createClient();
  const [totals, activeUsers, eventCounts] = await Promise.all([
    getPlatformTotals(supabase),
    getActiveUserCounts(supabase),
    getEventCounts(supabase, 30),
  ]);

  const maxCount = Math.max(1, ...eventCounts.map((e) => e.count));

  return (
    <PageShell width="2xl">
      <PageHeader title="Analytics" />

      <section className="mb-8">
        <div className="grid grid-cols-3 gap-2.5">
          <Stat label="Users" value={totals.profiles} />
          <Stat label="Vehicles" value={totals.vehicles} />
          <Stat label="Posts" value={totals.posts} />
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5">
          <Stat label="Active today" value={activeUsers.last24h} />
          <Stat label="Active this week" value={activeUsers.last7d} />
        </div>
      </section>

      <section>
        <SectionTitle>Events, 30 days (times logged · people)</SectionTitle>
        {eventCounts.length === 0 ? (
          <EmptyState card icon={<SpeedIcon />} title="No events yet" body="Events show up here once people use the app." />
        ) : (
          <div className="glass-raised elev-1 flex flex-col gap-3.5 rounded-[22px] p-4">
            {eventCounts.map((event) => (
              <div key={event.name}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.875rem]">
                  <span className="min-w-0 truncate">{event.name}</span>
                  <span className="numeral flex-shrink-0 text-muted">
                    {event.count.toLocaleString("en-US")}
                    {event.users > 0 && (
                      <span className="text-muted/70"> · {event.users.toLocaleString("en-US")} {event.users === 1 ? "person" : "people"}</span>
                    )}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/[0.08]">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(event.count / maxCount) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </PageShell>
  );
}
