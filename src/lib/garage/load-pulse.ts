import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { listVehiclesByOwner, listLeaderboardVehicleIds, listMainBoardVehicleIds, listVehicleIdsByCategory } from "@/lib/db/vehicles";
import { listActiveBuildsByVehicleIds, listAllRatingScores } from "@/lib/db/builds";
import { listBuildPartsForBuilds } from "@/lib/db/build-parts";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listPeerRatingsSince } from "@/lib/db/peer-ratings";
import { getPrimaryCrewForUser } from "@/lib/db/crew-stats";
import { countNewCrewMembersSince } from "@/lib/db/crew-members";
import { listUpcomingMeetups } from "@/lib/db/meetups";
import { getAttendeeCountsForMeetups, listMeetupIdsGoingTo } from "@/lib/db/meetup-attendees";
import { getUnopenedStreakChest } from "@/lib/db/streak-chests";
import { loadDailyTeaser } from "@/lib/daily/teaser";
import { battleNeedsVote, loadTodayBattles, nextBattleFor } from "@/lib/battles/load";
import { loadRankMovement } from "@/lib/leaderboard/load-movement";
import { computeRankPosition } from "@/lib/rating/rank-position";
import { rankForScore, tierProgress, type RankTier } from "@/lib/rating/rank";
import { calculateBudgetSummary } from "@/lib/builds/budget";
import { isOnMainBoard, VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/vehicles/category";
import { DAILY_TIME_ZONE, dailyDateKey } from "@/lib/daily/day";
import { MY_ROW_HASH } from "@/lib/leaderboard/my-row";
import { buildRow, crewRow, meetRow, pulseFirstName, ratingsRow, rankRow, type PulseRow } from "@/lib/garage/pulse";
import type { RankMovement } from "@/lib/leaderboard/movement";
import type { ShareBonusReminder } from "@/lib/promo/share-bonus";
import { loadShareBonusReminder } from "@/features/promo/load-share-bonus";

const DAY_MS = 24 * 60 * 60 * 1000;

export interface PulseHero {
  vehicleId: string;
  name: string;
  year: number | null;
  heroUrl: string | null;
  score: number | null;
  tier: RankTier | null;
  /** Points to the next tier up and how far through this one, for the
   * progress bar. Null with no score, or at the top. */
  pointsToNext: number | null;
  nextTier: RankTier | null;
  withinTier: number | null;
  movement: RankMovement | null;
}

export interface PulseToday {
  streak: { current: number; activeToday: boolean } | null;
  chestReady: boolean;
  daily: { title: string; done: boolean } | null;
  battle: { id: string; title: string; line: string; needsVote: boolean } | null;
  /** The Share SORZA offer, while there's something to do or wait on. */
  shareBonus: ShareBonusReminder;
}

export interface PulseData {
  userId: string;
  todayKey: string;
  firstName: string;
  hero: PulseHero;
  rows: PulseRow[];
  today: PulseToday;
}

/** The Garage Pulse for one person: their top car, what changed in the
 * last 24 hours, and what's open today. Everything is read from the real
 * tables (nothing stored for it), and each piece fails on its own: a
 * query that errors just drops its row, never the whole Pulse. Null for
 * someone with no cars yet (the Garage has its own first-run screen). */
export async function loadGaragePulse(
  supabase: SupabaseClient<Database>,
  userId: string,
  now: Date = new Date(),
): Promise<PulseData | null> {
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const [profile, vehicles] = await Promise.all([
    getProfileByUserId(supabase, userId).catch(() => null),
    listVehiclesByOwner(supabase, userId),
  ]);
  if (vehicles.length === 0 || !profile) return null;

  const builds = await listActiveBuildsByVehicleIds(supabase, vehicles.map((v) => v.id));
  const scoreOf = (vehicleId: string) => builds.get(vehicleId)?.score ?? null;
  const hero =
    [...vehicles].sort((a, b) => (scoreOf(b.id) ?? -1) - (scoreOf(a.id) ?? -1))[0];
  const heroBuild = builds.get(hero.id) ?? null;
  const heroScore = heroBuild?.score ?? null;
  const vehicleNames = new Map(vehicles.map((v) => [v.id, v.nickname || `${v.make} ${v.model}`]));

  const category = hero.category as VehicleCategory;
  const onMain = isOnMainBoard(hero.category);
  const ranked = heroScore != null && hero.ownership_verification_status === "approved";

  const rankPromise = (async (): Promise<PulseRow | null> => {
    if (!ranked || heroScore == null || !heroBuild) return null;
    const approved = await listLeaderboardVehicleIds(supabase);
    const ids = onMain
      ? await listMainBoardVehicleIds(supabase)
      : await listVehicleIdsByCategory(supabase, hero.category).then((inCategory) => {
          const set = new Set(approved);
          return inCategory.filter((id) => set.has(id));
        });
    const [scores, movement] = await Promise.all([
      listAllRatingScores(supabase, ids),
      loadRankMovement(supabase, ids, now).catch(() => new Map<string, RankMovement>()),
    ]);
    const position = computeRankPosition(heroScore, scores);
    return rankRow({
      rank: position.rank,
      gapToNext: position.gapToNext,
      boardSize: scores.length,
      boardLabel: onMain ? "the leaderboard" : `the ${VEHICLE_CATEGORY_LABELS[category] ?? "category"} board`,
      movement: movement.get(heroBuild.id) ?? null,
      href: onMain ? `/leaderboard${MY_ROW_HASH}` : `/leaderboard?category=${hero.category}${MY_ROW_HASH}`,
    });
  })().catch(() => null);

  const heroMovementPromise = (async (): Promise<RankMovement | null> => {
    if (!ranked || !heroBuild) return null;
    const ids = onMain ? await listMainBoardVehicleIds(supabase) : await listVehicleIdsByCategory(supabase, hero.category);
    const movement = await loadRankMovement(supabase, ids, now);
    return movement.get(heroBuild.id) ?? null;
  })().catch(() => null);

  const ratingsPromise = listPeerRatingsSince(supabase, vehicles.map((v) => v.id), since)
    .then((ratings) =>
      ratingsRow({ ratings, vehicleNames, href: (id) => (id ? `/garage/${id}` : "/garage") }),
    )
    .catch(() => null);

  const crewPromise = getPrimaryCrewForUser(supabase, userId)
    .then(async (primary) => {
      if (!primary) return null;
      const newMembers = await countNewCrewMembersSince(supabase, primary.crew.id, userId, since);
      return crewRow({ crewId: primary.crew.id, crewName: primary.crew.name, newMembers });
    })
    .catch(() => null);

  const meetPromise = (async (): Promise<PulseRow | null> => {
    const [going, upcoming] = await Promise.all([listMeetupIdsGoingTo(supabase, userId), listUpcomingMeetups(supabase)]);
    const goingSet = new Set(going);
    const next = upcoming.find((m) => goingSet.has(m.id));
    if (!next) return null;
    const counts = await getAttendeeCountsForMeetups(supabase, [next.id]);
    return meetRow({
      meetupId: next.id,
      title: next.title,
      startsAt: next.starts_at,
      othersGoing: Math.max(0, (counts.get(next.id) ?? 1) - 1),
      // A repeating meet carries its own time zone (0124); read it without
      // depending on that column being in the generated types yet.
      timeZone: (next as { timezone?: string | null }).timezone ?? DAILY_TIME_ZONE,
      now,
    });
  })().catch(() => null);

  const buildPromise = (async (): Promise<PulseRow | null> => {
    if (!heroBuild) return null;
    const parts = await listBuildPartsForBuilds(supabase, [heroBuild.id]);
    const summary = calculateBudgetSummary(parts, heroBuild.budget_cents);
    const planned = parts.filter((p) => p.status === "planned").length;
    return buildRow({
      vehicleId: hero.id,
      plannedCount: planned,
      plannedCents: summary.plannedCents,
      remainingCents: summary.remainingCents,
    });
  })().catch(() => null);

  const todayPromise = (async (): Promise<PulseToday> => {
    const [teaser, battles, chest, shareBonus] = await Promise.all([
      loadDailyTeaser(userId).catch(() => null),
      loadTodayBattles(supabase, userId).catch(() => []),
      getUnopenedStreakChest(supabase, userId).catch(() => null),
      loadShareBonusReminder(supabase, userId, now),
    ]);
    const battle = nextBattleFor(battles);
    const liveBattle = battle && !battle.ended ? battle : null;
    const myVote = liveBattle?.myVote ?? null;
    const pick = liveBattle && myVote ? (myVote === liveBattle.a.vehicleId ? liveBattle.a : liveBattle.b) : null;
    // Today's battles still waiting on this person's vote.
    const left = battles.filter(battleNeedsVote).length;
    return {
      streak: teaser?.streak ?? null,
      chestReady: Boolean(chest) || Boolean(teaser?.chestReady),
      daily: teaser ? { title: teaser.title, done: teaser.tookPartToday } : null,
      battle: liveBattle
        ? {
            id: liveBattle.id,
            title: `${liveBattle.a.title} vs ${liveBattle.b.title}`,
            line:
              left > 1
                ? `${left} battles to vote on today`
                : left === 1
                  ? "Pick the better build"
                  : liveBattle.isOwner
                    ? "Your car is in this one"
                    : pick
                      ? `You picked the ${pick.title}`
                      : "Pick the better build",
            needsVote: left > 0,
          }
        : null,
      shareBonus,
    };
  })().catch((): PulseToday => ({ streak: null, chestReady: false, daily: null, battle: null, shareBonus: null }));

  const heroImagePromise = hero.hero_media_id
    ? getMediaByIds(supabase, [hero.hero_media_id]).then((m) => (m[0] ? publicMediaUrl(supabase, m[0].storage_path) : null)).catch(() => null)
    : Promise.resolve(null);

  const [rank, ratings, crew, meet, build, today, heroUrl, heroMovement] = await Promise.all([
    rankPromise,
    ratingsPromise,
    crewPromise,
    meetPromise,
    buildPromise,
    todayPromise,
    heroImagePromise,
    heroMovementPromise,
  ]);

  const progress = heroScore != null ? tierProgress(heroScore) : null;
  return {
    userId,
    todayKey: dailyDateKey(now),
    firstName: pulseFirstName(profile.display_name, profile.username),
    hero: {
      vehicleId: hero.id,
      name: vehicleNames.get(hero.id) ?? `${hero.make} ${hero.model}`,
      year: hero.year ?? null,
      heroUrl,
      score: heroScore,
      tier: heroScore != null ? rankForScore(heroScore) : null,
      pointsToNext: progress?.pointsToNext ?? null,
      nextTier: progress?.next ?? null,
      withinTier: progress ? progress.withinTier : null,
      movement: heroMovement,
    },
    // Most newsworthy first: your rank, then who rated you, your crew,
    // then what's on your calendar and workbench.
    rows: [rank, ratings, crew, meet, build].filter((row): row is PulseRow => row !== null),
    today,
  };
}
