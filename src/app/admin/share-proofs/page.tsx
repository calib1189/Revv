import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfilesByIds } from "@/lib/db/profiles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listPendingShareProofs } from "@/lib/db/share-proofs";
import { listAdminGrantRecipients } from "@/lib/db/points";
import { SHARE_BONUS } from "@/lib/promo/share-bonus";
import { ShareProofRow, type ShareProofRowData } from "@/features/admin/share-proof-row";

/** Share SORZA proofs waiting on a look (0146), oldest first. */
export default async function AdminShareProofsPage() {
  const supabase = await createClient();
  const proofs = await listPendingShareProofs(supabase);
  const userIds = [...new Set(proofs.map((p) => p.user_id))];
  const [profiles, media, paid] = await Promise.all([
    getProfilesByIds(supabase, userIds),
    getMediaByIds(supabase, proofs.map((p) => p.media_id)),
    // The layout has already checked this is an admin.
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
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold tracking-tight">Share proofs</h1>
      <p className="mb-6 text-sm text-muted">
        Approve if the screenshot shows a real post about SORZA on their own account. Approving adds{" "}
        {SHARE_BONUS.points} points and tells them; each person can only be paid once.
      </p>

      {rows.length === 0 ? (
        <p className="text-sm text-muted">No proofs waiting.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows.map((row) => (
            <ShareProofRow key={row.id} data={row} />
          ))}
        </ul>
      )}
    </div>
  );
}
