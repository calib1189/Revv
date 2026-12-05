import type { Metadata } from "next";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getProfileByUserId } from "@/lib/db/profiles";
import { loadPastBattles, loadTodayBattles, loadYesterdayBattles, nextBattleFor } from "@/lib/battles/load";
import { BattlePageBody } from "@/features/battles/battle-page-body";
import { BattleResultGate } from "@/features/battles/battle-result-gate";
import { BATTLE_SEEN_COOKIE, shouldLeadWithResults } from "@/lib/battles/seen";

export const metadata: Metadata = {
  title: "Build Battle",
  description: "Real builds, head to head. Three new SORZA Build Battles every day.",
};

/** Today's battles, opening on the next one to vote in, with the recent results underneath. The first
 * visit after a day's battles end opens on all of their results, one after another. */
export default async function TodayBattlePage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const [today, yesterday, past, profile] = await Promise.all([
    loadTodayBattles(supabase, user?.id ?? null),
    loadYesterdayBattles(supabase, user?.id ?? null),
    loadPastBattles(supabase, user?.id ?? null, 9),
    user ? getProfileByUserId(supabase, user.id).catch(() => null) : Promise.resolve(null),
  ]);
  const seen = (await cookies()).get(BATTLE_SEEN_COOKIE)?.value;
  return (
    <>
      {shouldLeadWithResults(yesterday, seen) && <BattleResultGate views={yesterday} isAuthenticated={Boolean(user)} />}
      <BattlePageBody
        today={today}
        startId={nextBattleFor(today)?.id ?? null}
        past={past}
        isAuthenticated={Boolean(user)}
        viewerUsername={profile?.username ?? null}
      />
    </>
  );
}
