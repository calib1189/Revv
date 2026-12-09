import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getCreatorPartner, loadCreatorEarnings } from "@/lib/db/creators";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { SITE_URL } from "@/lib/site-url";
import { EarningsSummary } from "@/features/creators/earnings-summary";

/**
 * A creator partner's own earnings, on their Invite page. Renders nothing
 * for everyone else (or before 0150 is applied).
 *
 * Their deal and ledger are read as them (RLS: their own rows). What
 * their invitees bought isn't theirs to read, so that's read with the
 * service role on the server, only after the deal confirms this is a
 * partner, and only the totals reach the page.
 */
export async function MyCreatorEarnings({ supabase, userId }: { supabase: SupabaseClient<Database>; userId: string }) {
  const partner = await getCreatorPartner(supabase, userId).catch(() => null);
  if (!partner) return null;

  let report;
  try {
    report = await loadCreatorEarnings(supabase, createServiceRoleClient(), partner);
  } catch {
    return (
      <section className="glass-raised elev-1 rounded-[22px] p-5">
        <h2 className="text-[1.0625rem] font-semibold">Creator earnings</h2>
        <p className="mt-2 text-[0.875rem] text-muted">Couldn&apos;t load your earnings right now. Try again in a bit.</p>
      </section>
    );
  }

  const link = partner.ref_code ? `${SITE_URL.replace(/^https?:\/\//, "")}/download?ref=${partner.ref_code}` : null;
  return (
    <section className="glass-raised elev-1 flex flex-col gap-4 rounded-[22px] p-5">
      <div>
        <h2 className="text-[1.0625rem] font-semibold">Creator earnings</h2>
        <p className="mt-1 text-[0.8125rem] leading-snug text-muted">
          You&apos;re a founding creator. Updated live from what the people you brought in spend.
        </p>
      </div>
      {link && <p className="break-all rounded-xl bg-white/[0.04] px-3 py-2 font-mono text-[0.8125rem]">{link}</p>}
      <EarningsSummary report={report} viewer="creator" />
      {report.earnings.referredCount === 0 && (
        <p className="text-[0.8125rem] text-muted">
          No signups yet. Share your link, and anyone new can also type your username when the app asks who invited them.
        </p>
      )}
    </section>
  );
}
