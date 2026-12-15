import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { loadPastBattles } from "@/lib/battles/load";
import { PastBattles } from "@/features/battles/past-battles";

export const metadata: Metadata = {
  title: "Build Battle Results",
  description: "Every recent SORZA Build Battle: which car won, by how much, and the upsets.",
  alternates: { canonical: "/battle/results" },
};

/** Every recent battle's result, by day. Each opens to watch it again. */
export default async function BattleResultsPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const past = await loadPastBattles(supabase, user?.id ?? null, 45);
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <PageHeader title="Battle results" back={{ href: "/battle", label: "Today's battles" }} className="" />
      {past.length > 0 ? (
        <PastBattles battles={past} title={null} />
      ) : (
        <EmptyState card title="No results yet" body="Battles show their results the day after. Vote in today's to be part of one." />
      )}
    </div>
  );
}
