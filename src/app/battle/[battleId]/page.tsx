import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getProfileByUserId } from "@/lib/db/profiles";
import { loadBattleViewById, loadTodayBattles, nextBattleFor } from "@/lib/battles/load";
import { BattlePageBody } from "@/features/battles/battle-page-body";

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
  return { title: `${title} · SORZA`, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

/** One battle: what a shared link opens. Live, it opens on that battle
 * with the day's others a tap away; ended, it shows the result under
 * today's battles, so a late tap on an old link still lands somewhere
 * to vote. */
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

  const today = await loadTodayBattles(supabase, user?.id ?? null);
  const isToday = today.some((b) => b.id === view.id);
  return view.ended && today.length > 0 ? (
    <BattlePageBody
      today={today}
      startId={nextBattleFor(today)?.id ?? null}
      previous={view}
      isAuthenticated={Boolean(user)}
      viewerUsername={profile?.username ?? null}
    />
  ) : (
    <BattlePageBody
      today={isToday ? today : [view]}
      startId={view.id}
      previous={null}
      isAuthenticated={Boolean(user)}
      viewerUsername={profile?.username ?? null}
    />
  );
}
