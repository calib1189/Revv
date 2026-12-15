import { formatSaleAmount, SALE_KIND_LABELS, saleTotals, type Sale, type SaleKind } from "@/lib/sales/sale";
import { relativeTime } from "@/lib/format/relative-time";
import { GroupedList, GroupedRow, RowIcon, SectionTitle } from "@/components/ui/grouped-list";
import {
  BoltIcon,
  DecalIcon,
  GalleryIcon,
  GemIcon,
  ReceiptIcon,
  ShoppingBagIcon,
  StarIcon,
  TimerIcon,
} from "@/components/ui/icons";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const SALES_DAYS = 90;

const KIND_STYLE: Record<SaleKind, { icon: typeof GemIcon; color: string }> = {
  points: { icon: StarIcon, color: "#ff9f0a" },
  tee: { icon: ShoppingBagIcon, color: "#ff4433" },
  poster: { icon: GalleryIcon, color: "#5e5ce6" },
  decal: { icon: DecalIcon, color: "#30d158" },
  ad: { icon: GemIcon, color: "#30b0c7" },
  meet: { icon: TimerIcon, color: "#ff9f0a" },
  shop_promotion: { icon: BoltIcon, color: "#bf5af2" },
};

/** Admin → Sales: what came in lately, then each sale, newest first.
 * Amounts are what the buyer paid, before Stripe's or Apple's cut. */
export function SalesView({ sales, usernames, now }: { sales: Sale[]; usernames: Record<string, string>; now: number }) {
  const totals = saleTotals(sales, now);

  const stats = [
    { label: "Last 24 hours", value: totals.day },
    { label: "Last 7 days", value: totals.week },
    { label: "Last 30 days", value: totals.month },
  ];

  return (
    <PageShell width="2xl">
      <PageHeader title="Sales" description="Everything bought with real money. You get a push for each one." />

      <section className="mb-8">
        <div className="grid grid-cols-3 gap-2.5">
          {stats.map(({ label, value }) => (
            <div key={label} className="glass-raised elev-1 rounded-[18px] px-3 py-3.5">
              <p className="numeral text-[1.25rem] leading-none tabular-nums">{formatSaleAmount(value)}</p>
              <p className="mt-1.5 text-[0.75rem] text-muted">{label}</p>
            </div>
          ))}
        </div>
        <p className="mt-2 px-1 text-[0.75rem] text-muted">Before Stripe and Apple fees. Refunds left out.</p>
      </section>

      <section>
        <SectionTitle action={sales.length > 0 ? `${sales.length} in ${SALES_DAYS} days` : undefined}>Recent sales</SectionTitle>
        {sales.length === 0 ? (
          <EmptyState
            card
            icon={<ReceiptIcon />}
            title="No sales yet"
            body={`Purchases from the last ${SALES_DAYS} days show up here.`}
          />
        ) : (
          <GroupedList>
            {sales.map((sale) => {
              const { icon: Icon, color } = KIND_STYLE[sale.kind];
              const username = usernames[sale.buyerId];
              return (
                <GroupedRow
                  key={sale.id}
                  href={username ? `/u/${username}` : undefined}
                  icon={
                    <RowIcon color={color}>
                      <Icon />
                    </RowIcon>
                  }
                  label={sale.title}
                  detail={
                    <>
                      <span>
                        {username ? `@${username}` : "Deleted account"} · {SALE_KIND_LABELS[sale.kind]}
                        {sale.detail ? ` · ${sale.detail}` : ""} ·{" "}
                        <span suppressHydrationWarning>{relativeTime(sale.createdAt)}</span>
                      </span>
                      {sale.problem && <span className="mt-0.5 block text-danger">{sale.problem}</span>}
                    </>
                  }
                  value={
                    <span className={`tabular-nums ${sale.refunded ? "line-through" : "font-semibold text-foreground"}`}>
                      {formatSaleAmount(sale.amountCents)}
                    </span>
                  }
                />
              );
            })}
          </GroupedList>
        )}
      </section>
    </PageShell>
  );
}
