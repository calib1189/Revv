import { createClient } from "@/lib/supabase/server";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listCreatorPartners, loadCreatorEarnings } from "@/lib/db/creators";
import { formatShare } from "@/lib/creators/earnings";
import { formatCentsExact } from "@/lib/format/money";
import { EarningsSummary } from "@/features/creators/earnings-summary";
import { AddCreatorForm, LedgerEntryForm } from "@/features/creators/creator-forms";
import { SITE_URL } from "@/lib/site-url";

/**
 * Creator revenue-share deals (0150): what each creator is owed right
 * now, worked out from their invites and what those people bought, and
 * the payouts sent by hand. Nothing here pays anyone automatically.
 */
export default async function AdminCreatorsPage() {
  const supabase = await createClient();
  const partners = await listCreatorPartners(supabase);
  // An admin can read every purchase (0119), so their own client works
  // for the purchases too.
  const [reports, profiles] = await Promise.all([
    Promise.all(partners.map((p) => loadCreatorEarnings(supabase, supabase, p))),
    getProfilesByIds(
      supabase,
      partners.map((p) => p.user_id),
    ),
  ]);
  const usernameById = new Map(profiles.map((p) => [p.id, p.username]));
  const site = SITE_URL.replace(/^https?:\/\//, "");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Creators</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Creators on a revenue-share deal. Anyone who signs up through their link (or types their username or code
          under &quot;Did someone invite you?&quot;) is theirs, and they earn their share of what that person spends.
          Shares are of what SORZA keeps: Apple&apos;s and Google&apos;s 15% comes off in-app purchases first; web
          purchases count in full. Pay out by hand, then record it here.
        </p>
      </div>

      {reports.length === 0 ? (
        <p className="text-sm text-muted">No creator deals yet. Add the first one below.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {reports.map((report) => {
            const { partner, ledger } = report;
            const username = usernameById.get(partner.user_id) ?? "unknown";
            const code = partner.ref_code ?? username;
            return (
              <li key={partner.user_id} className="glass-raised elev-1 flex flex-col gap-4 rounded-[22px] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <a href={`/u/${username}`} className="text-[1.0625rem] font-semibold">
                    @{username}
                  </a>
                  <span className="text-[0.75rem] text-muted">
                    since {new Date(partner.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </span>
                </div>
                <p className="break-all rounded-xl bg-white/[0.04] px-3 py-2 font-mono text-[0.8125rem]">
                  {site}/download?ref={code}
                </p>
                <EarningsSummary report={report} viewer="admin" />
                <p className="text-[0.75rem] text-muted">
                  Also agreed: {formatShare(partner.sponsorship_share_bps)} of sponsorships they bring,{" "}
                  {formatShare(partner.merch_share_bps)} of merch drop profit. Add those as earnings when they happen.
                  {partner.notes ? ` Notes: ${partner.notes}` : ""}
                </p>
                {ledger.length > 0 && (
                  <ul className="flex flex-col divide-y divide-white/[0.06] text-[0.8125rem]">
                    {ledger.map((entry) => (
                      <li key={entry.id} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="font-medium">{entry.kind === "payout" ? "Paid" : "Earned"}</span>{" "}
                          <span className="text-muted">· {entry.note}</span>
                        </span>
                        <span className={`numeral tabular-nums ${entry.kind === "payout" ? "text-muted" : "text-success"}`}>
                          {entry.kind === "payout" ? "−" : "+"}
                          {formatCentsExact(entry.amount_cents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <LedgerEntryForm partnerId={partner.user_id} username={username} />
              </li>
            );
          })}
        </ul>
      )}

      <AddCreatorForm />
    </div>
  );
}
