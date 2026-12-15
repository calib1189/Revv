import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getVehicleById } from "@/lib/db/vehicles";
import { VehicleForm } from "@/features/garage/vehicle-form";
import { updateVehicleAction } from "@/features/garage/actions";
import { PageHeader, PageShell } from "@/components/ui/page-header";

export default async function EditVehiclePage({
  params,
}: {
  params: Promise<{ vehicleId: string }>;
}) {
  const { vehicleId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/garage/${vehicleId}/edit`);

  const supabase = await createClient();
  const vehicle = await getVehicleById(supabase, vehicleId);
  if (!vehicle) notFound();
  if (vehicle.owner_id !== user.id) redirect(`/garage/${vehicleId}`);

  return (
    <PageShell>
      <PageHeader
        title="Edit vehicle"
        back={{ href: `/garage/${vehicleId}`, label: vehicle.nickname || `${vehicle.make} ${vehicle.model}` }}
      />
      <VehicleForm
        action={updateVehicleAction.bind(null, vehicleId)}
        vehicle={vehicle}
        submitLabel="Save changes"
      />
    </PageShell>
  );
}
