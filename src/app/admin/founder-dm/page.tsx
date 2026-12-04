import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { FOUNDER_DM_DEFAULT } from "@/lib/admin/founder-dm";
import { loadFounderDmAudience } from "@/features/admin/load-founder-dm";
import { FounderDmForm } from "@/features/admin/founder-dm-form";

/** A personal DM from this account to everyone it hasn't talked to yet. */
export default async function AdminFounderDmPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/founder-dm");

  // The admin layout has already checked this is an admin.
  const service = createServiceRoleClient();
  const [me, audience] = await Promise.all([
    getProfileByUserId(service, user.id),
    loadFounderDmAudience(service, user.id),
  ]);
  const { recipients, talkedToCount } = audience;

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Founder DM</h1>
      <p className="mb-6 text-sm text-muted">
        Sends as a normal DM from @{me?.username ?? "you"} to everyone you haven&apos;t talked to yet, with a
        message notification. Skips the {talkedToCount} {talkedToCount === 1 ? "person" : "people"} you already
        have a conversation with, banned accounts, and anyone on either side of a block. Replies land in your
        Messages.
      </p>

      {recipients.length === 0 ? (
        <p className="text-sm text-muted">You&apos;ve already talked to everyone. Nobody new to send to.</p>
      ) : (
        <FounderDmForm initial={FOUNDER_DM_DEFAULT} count={recipients.length} sample={recipients[0] ?? null} />
      )}
    </div>
  );
}
