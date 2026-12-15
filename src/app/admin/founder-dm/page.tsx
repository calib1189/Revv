import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { FOUNDER_DM_DEFAULT } from "@/lib/admin/founder-dm";
import { requireAdminPage } from "@/lib/admin/require-admin-page";
import { loadFounderDmAudience } from "@/features/admin/load-founder-dm";
import { FounderDmForm } from "@/features/admin/founder-dm-form";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ChatBubbleIcon } from "@/components/ui/icons";

/** A personal DM from this account to everyone it hasn't talked to yet. */
export default async function AdminFounderDmPage() {
  // Reads with the service role, so it checks for itself rather than
  // relying on the layout (require-admin-page.ts).
  const { userId } = await requireAdminPage();

  const service = createServiceRoleClient();
  const [me, audience] = await Promise.all([
    getProfileByUserId(service, userId),
    loadFounderDmAudience(service, userId),
  ]);
  const { recipients, talkedToCount } = audience;

  return (
    <PageShell width="2xl">
      <PageHeader
        title="Founder DM"
        description={
          <>
            A normal DM from @{me?.username ?? "you"} to everyone you haven&apos;t talked to yet. Skips the{" "}
            {talkedToCount} {talkedToCount === 1 ? "person" : "people"} you already have a conversation with, banned
            accounts and blocks. Replies land in Messages.
          </>
        }
      />

      {recipients.length === 0 ? (
        <EmptyState
          card
          icon={<ChatBubbleIcon />}
          title="Nobody new to message"
          body="You've already talked to everyone."
        />
      ) : (
        <FounderDmForm initial={FOUNDER_DM_DEFAULT} count={recipients.length} sample={recipients[0] ?? null} />
      )}
    </PageShell>
  );
}
