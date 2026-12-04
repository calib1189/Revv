import type { Metadata } from "next";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getProfileByUserId } from "@/lib/db/profiles";
import { loadPastBattles, loadTodayBattles, loadYesterdayBattle, nextBattleFor } from "@/lib/battles/load";
import { BattlePageBody } from "@/features/battles/battle-page-body";
import { BattleResultGate } from "@/features/battles/battle-result-gate";
import { BATTLE_SEEN_COOKIE, shouldLeadWithResult } from "@/lib/battles/seen";

export const metadata: Metadata = {
  title: "Build Battle · SORZA",
  description: "Real builds, head to head. Three new SORZA Build Battles every day.",
};

/** Today's battles, opening on the next one to vote in, with yesterday's result and the ones before it
 * underneath. The first visit after a battle ends opens on that result. */
export default async function TodayBattlePage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const [today, previous, past, profile] = await Promise.all([
    loadTodayBattles(supabase, user?.id ?? null),
    loadYesterdayBattle(supabase, user?.id ?? null),
    loadPastBattles(supabase, user?.id ?? null),
    user ? getProfileByUserId(supabase, user.id).catch(() => null) : Promise.resolve(null),
  ]);
  const seen = (await cookies()).get(BATTLE_SEEN_COOKIE)?.value;
  return (
    <>
      {previous && shouldLeadWithResult(previous, seen) && (
        <BattleResultGate view={previous} isAuthenticated={Boolean(user)} />
      )}
      <BattlePageBody
        today={today}
        startId={nextBattleFor(today)?.id ?? null}
        previous={previous}
        past={past.filter((b) => b.id !== previous?.id)}
        isAuthenticated={Boolean(user)}
        viewerUsername={profile?.username ?? null}
      />
    </>
  );
}
