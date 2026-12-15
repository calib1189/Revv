import { createClient } from "@/lib/supabase/server";
import { listAllParts } from "@/lib/db/parts";
import { AdminPartsClient } from "@/features/admin/admin-parts-client";
import { PageHeader, PageShell } from "@/components/ui/page-header";

export default async function AdminPartsPage() {
  const supabase = await createClient();
  const parts = await listAllParts(supabase);

  return (
    <PageShell width="2xl">
      <PageHeader title="Parts catalog" />
      <AdminPartsClient parts={parts} />
    </PageShell>
  );
}
