import type { CreatorEarningsReport } from "@/lib/db/creators";
import { formatShare } from "@/lib/creators/earnings";
import { formatCentsExact } from "@/lib/format/money";

function Stat({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-muted">{label}</span>
      <span className={`numeral tabular-nums ${strong ? "text-[1.375rem] font-bold" : "text-[1.0625rem] font-semibold"}`}>
        {value}
      </span>
    </div>
  );
}

/** The numbers of a creator deal: who they brought, what those people
 * spent, the share earned, and what's been paid. Shared by the admin
 * Creators page and the creator's own Invite page. */
export function EarningsSummary({ report, viewer }: { report: CreatorEarningsReport; viewer: "creator" | "admin" }) {
  const { partner, earnings } = report;
  const theirs = viewer === "creator" ? "your" : "their";
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Owed now" value={formatCentsExact(earnings.balanceCents)} strong />
        <Stat label="Signed up" value={String(earnings.referredCount)} />
        <Stat label="Spent (after store fees)" value={formatCentsExact(earnings.revenueCents)} />
        <Stat label="Paid so far" value={formatCentsExact(earnings.paidCents)} />
      </div>
      <p className="text-[0.8125rem] leading-relaxed text-muted">
        {formatShare(partner.referral_share_bps)} of what people who joined through{" "}
        {partner.ref_code ? `the code ${partner.ref_code} or ${theirs} username` : `${theirs} invites`} spend in their first{" "}
        {partner.referral_months} months, after Apple&apos;s and Google&apos;s fees: {formatCentsExact(earnings.referralEarnedCents)} from{" "}
        {earnings.payingCount} {earnings.payingCount === 1 ? "buyer" : "buyers"}
        {earnings.creditsCents > 0 ? `, plus ${formatCentsExact(earnings.creditsCents)} from merch and sponsorships` : ""}.
      </p>
    </div>
  );
}
