import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfilesByIds } from "@/lib/db/profiles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listPendingShareProofs } from "@/lib/db/share-proofs";
import { listAdminGrantRecipients } from "@/lib/db/points";
import { SHARE_BONUS } from "@/lib/promo/share-bonus";
import { ShareProofRow, type ShareProofRowData } from "@/features/admin/share-proof-row";
import { ReviewList } from "@/features/admin/review-ui";
import { requireAdminPage } from "@/lib/admin/require-admin-page";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PersonPlusIcon } from "@/components/ui/icons";

/** Share SORZA proofs waiting on a look (0146), oldest first. */
export default async function AdminShareProofsPage() {
  // Reads the ledger with the service role, so it checks for itself
  // rather than relying on the layout (require-admin-page.ts).
  await requireAdminPage();
  const supabase = await createClient();
  const proofs = await listPendingShareProofs(supabase);
  const userIds = [...new Set(proofs.map((p) => p.user_id))];
  const [profiles, media, paid] = await Promise.all([
    getProfilesByIds(supabase, userIds),
    getMediaByIds(supabase, proofs.map((p) => p.media_id)),
    listAdminGrantRecipients(createServiceRoleClient(), SHARE_BONUS.id, userIds),
  ]);
  const usernameById = new Map(profiles.map((p) => [p.id, p.username]));
  const urlByMediaId = new Map(media.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));

  const rows: ShareProofRowData[] = proofs.map((p) => ({
    id: p.id,
    submittedAt: p.created_at,
    username: usernameById.get(p.user_id) ?? "unknown",
    screenshotUrl: urlByMediaId.get(p.media_id) ?? null,
    link: p.link,
    alreadyPaid: paid.has(p.user_id),
  }));

  return (
    <PageShell width="2xl">
      <PageHeader
        title="Share proofs"
        description={`Approve if the screenshot shows a real post about SORZA on their own account. Approving adds ${SHARE_BONUS.points} Coins and tells them; each person is paid once.`}
      />

      {rows.length === 0 ? (
        <EmptyState card icon={<PersonPlusIcon />} title="All caught up" body="No proofs waiting." />
      ) : (
        <ReviewList>
          {rows.map((row) => (
            <ShareProofRow key={row.id} data={row} />
          ))}
        </ReviewList>
      )}
    </PageShell>
  );
}
