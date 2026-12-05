import type { Metadata } from "next";
import Link from "next/link";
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
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-6 sm:px-6">
      <div>
        <Link href="/battle" className="text-[0.875rem] font-semibold text-accent">
          Today&apos;s battles
        </Link>
        <h1 className="mt-2 text-[2.125rem] font-bold leading-tight tracking-[-0.03em]">Battle results</h1>
      </div>
      {past.length > 0 ? (
        <PastBattles battles={past} title={null} />
      ) : (
        <div className="glass-raised elev-1 rounded-[22px] p-5">
          <p className="text-[0.9375rem] font-semibold">No results yet</p>
          <p className="mt-1 text-[0.875rem] text-muted">Battles show their results the day after. Vote in today&apos;s to be part of one.</p>
        </div>
      )}
    </div>
  );
}
