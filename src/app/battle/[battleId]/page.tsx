import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getProfileByUserId } from "@/lib/db/profiles";
import { loadBattleViewById, loadTodayBattles, nextBattleFor } from "@/lib/battles/load";
import { BattlePageBody, battleScreenHeight } from "@/features/battles/battle-page-body";
import { BattleResultPage } from "@/features/battles/battle-result-page";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: { params: Promise<{ battleId: string }> }): Promise<Metadata> {
  const { battleId } = await params;
  if (!UUID.test(battleId)) return {};
  const view = await loadBattleViewById(await createClient(), battleId, null);
  if (!view) return {};
  const title = `${view.a.title} vs ${view.b.title}`;
  const description = view.ended
    ? "See who won this SORZA Build Battle."
    : "Which build wins? Vote in today's SORZA Build Battle.";
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

/** One battle: what a shared link opens. Live, it opens on that battle
 * with the day's others a tap away; ended, it plays that battle's result,
 * which is also how a past result is watched again. */
export default async function BattlePage({ params }: { params: Promise<{ battleId: string }> }) {
  const { battleId } = await params;
  if (!UUID.test(battleId)) notFound();

  const supabase = await createClient();
  const user = await getCurrentUser();
  const [view, profile] = await Promise.all([
    loadBattleViewById(supabase, battleId, user?.id ?? null),
    user ? getProfileByUserId(supabase, user.id).catch(() => null) : Promise.resolve(null),
  ]);
  if (!view) notFound();

  if (view.ended && view.result && view.result.a + view.result.b > 0) {
    return <BattleResultPage view={view} isAuthenticated={Boolean(user)} height={battleScreenHeight(Boolean(user))} />;
  }

  // Live, or ended with no votes to reveal: the day's battles.
  const today = await loadTodayBattles(supabase, user?.id ?? null);
  const isToday = today.some((b) => b.id === view.id);
  return (
    <BattlePageBody
      today={isToday || view.ended ? today : [view]}
      startId={isToday ? view.id : (nextBattleFor(today)?.id ?? null)}
      isAuthenticated={Boolean(user)}
      viewerUsername={profile?.username ?? null}
    />
  );
}
