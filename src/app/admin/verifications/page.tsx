import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listVehiclesAwaitingApproval, listVehiclesByOwner } from "@/lib/db/vehicles";
import { listActiveBuildScores } from "@/lib/db/builds";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { VerificationRow, type VerificationRowData } from "@/features/admin/verification-row";
import { ReviewList } from "@/features/admin/review-ui";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { CheckIcon } from "@/components/ui/icons";

export default async function AdminVerificationsPage() {
  const supabase = await createClient();
  const vehicles = await listVehiclesAwaitingApproval(supabase);
  const scoreByVehicleId = await listActiveBuildScores(supabase, vehicles.map((v) => v.id));
  const owners = await Promise.all(
    vehicles.map((v) => getProfileByUserId(supabase, v.owner_id)),
  );
  const ownerById = new Map(owners.filter(Boolean).map((p) => [p!.id, p!]));

  // Prior vehicle/verification history per owner — same reasoning as the
  // ad review queue's prior-campaign history: a first-time submission and
  // someone with a string of rejected verifications shouldn't look
  // identical to a reviewer. Deduped in case one owner has more than one
  // vehicle pending at once.
  const uniqueOwnerIds = [...new Set(vehicles.map((v) => v.owner_id))];
  const historyByOwnerId = new Map(
    await Promise.all(
      uniqueOwnerIds.map(async (id) => {
        const past = await listVehiclesByOwner(supabase, id);
        return [
          id,
          {
            total: past.length,
            rejected: past.filter((v) => v.ownership_verification_status === "rejected").length,
          },
        ] as const;
      }),
    ),
  );

  // The car's own cover photo is what gets judged now. An older
  // username-on-paper submission is shown instead when there is one.
  const photoMediaId = (v: (typeof vehicles)[number]) => v.ownership_verification_media_id ?? v.hero_media_id;
  const mediaIds = vehicles.map(photoMediaId).filter((id): id is string => Boolean(id));
  const media = await getMediaByIds(supabase, mediaIds);
  const photoUrlByMediaId = new Map(
    media.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );

  const rows: VerificationRowData[] = vehicles.map((vehicle) => {
    const owner = ownerById.get(vehicle.owner_id);
    const history = historyByOwnerId.get(vehicle.owner_id);
    return {
      vehicleId: vehicle.id,
      vehicleTitle:
        vehicle.nickname || `${vehicle.year ?? ""} ${vehicle.make ?? ""} ${vehicle.model ?? ""}`.trim(),
      year: vehicle.year,
      make: vehicle.make,
      model: vehicle.model,
      trim: vehicle.trim,
      engine: vehicle.engine,
      drivetrain: vehicle.drivetrain,
      color: vehicle.color,
      mileage: vehicle.mileage,
      description: vehicle.description,
      submittedAt: vehicle.created_at,
      ownerUsername: owner?.username ?? "unknown",
      ownerMemberSince: owner?.created_at ?? null,
      priorVehicleCount: (history?.total ?? 1) - 1,
      priorRejectedCount: history?.rejected ?? 0,
      photoUrl: photoMediaId(vehicle) ? (photoUrlByMediaId.get(photoMediaId(vehicle)!) ?? null) : null,
      score: scoreByVehicleId.get(vehicle.id) ?? null,
      previousRejectionReason:
        vehicle.ownership_verification_status === "pending" ? (vehicle.ownership_rejection_reason ?? null) : null,
    };
  });

  return (
    <PageShell width="2xl">
      <PageHeader
        title="New cars"
        description="Approve a car that looks real and theirs, not a photo pulled off the internet. Approved cars go on the leaderboard once they have a score."
      />

      {rows.length === 0 ? (
        <EmptyState card icon={<CheckIcon />} title="All caught up" body="No new cars to approve." />
      ) : (
        <ReviewList>
          {rows.map((row) => (
            <VerificationRow key={row.vehicleId} data={row} />
          ))}
        </ReviewList>
      )}
    </PageShell>
  );
}
