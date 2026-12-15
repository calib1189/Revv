import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { NewVehicleClient } from "@/features/garage/new-vehicle-client";
import { PageHeader, PageShell } from "@/components/ui/page-header";

export default async function NewVehiclePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/garage/new");

  return (
    <PageShell>
      <PageHeader title="New vehicle" />
      <NewVehicleClient userId={user.id} />
    </PageShell>
  );
}
