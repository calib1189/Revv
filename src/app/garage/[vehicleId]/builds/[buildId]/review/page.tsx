import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getVehicleById } from "@/lib/db/vehicles";
import { getBuildById } from "@/lib/db/builds";
import { listBuildParts } from "@/lib/db/build-parts";
import { getPartsByIds } from "@/lib/db/parts";
import {
  acceptDraftBuildAction,
  discardDraftBuildAction,
  removeDraftBuildPartAction,
  getSourceVehicleForBuild,
} from "@/features/builds/copy-build-actions";
import { compareVehicles } from "@/lib/builds/compare-vehicles";
import { DraftReview } from "@/features/builds/draft-review";
import { PageHeader, PageShell } from "@/components/ui/page-header";

export default async function ReviewDraftBuildPage({
  params,
}: {
  params: Promise<{ vehicleId: string; buildId: string }>;
}) {
  const { vehicleId, buildId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/garage/${vehicleId}/builds/${buildId}/review`);

  const supabase = await createClient();
  const [vehicle, build] = await Promise.all([
    getVehicleById(supabase, vehicleId),
    getBuildById(supabase, buildId),
  ]);
  if (!vehicle || !build || build.vehicle_id !== vehicleId) notFound();
  if (vehicle.owner_id !== user.id) redirect(`/garage/${vehicleId}`);
  if (build.status !== "draft") redirect(`/garage/${vehicleId}`);

  const [buildParts, sourceVehicle] = await Promise.all([
    listBuildParts(supabase, build.id),
    getSourceVehicleForBuild(build.copied_from_build_id),
  ]);
  const linkedParts = await getPartsByIds(
    supabase,
    buildParts.map((p) => p.part_id).filter((id): id is string => Boolean(id)),
  );
  const partsById = new Map(linkedParts.map((p) => [p.id, p]));

  const comparison = sourceVehicle ? compareVehicles(sourceVehicle, vehicle) : null;
  const totalCents = buildParts.reduce(
    (sum, p) => sum + (p.price_cents ?? 0),
    0,
  );

  return (
    <PageShell>
      <PageHeader
        title="Review build"
        eyebrow="Draft build"
        back={{ href: `/garage/${vehicleId}`, label: vehicle.nickname || `${vehicle.make} ${vehicle.model}` }}
        description={
          sourceVehicle
            ? `Copied from ${sourceVehicle.nickname || `${sourceVehicle.make} ${sourceVehicle.model}`}. Nothing is saved to your active build until you accept.`
            : "Nothing is saved to your active build until you accept."
        }
      />

      <DraftReview
        buildParts={buildParts}
        partsById={partsById}
        differences={comparison?.differences ?? []}
        totalCents={totalCents}
        acceptAction={acceptDraftBuildAction.bind(null, vehicleId, buildId)}
        discardAction={discardDraftBuildAction.bind(null, vehicleId, buildId)}
        removeActionFor={(partId) => removeDraftBuildPartAction.bind(null, partId, vehicleId, buildId)}
      />
    </PageShell>
  );
}
