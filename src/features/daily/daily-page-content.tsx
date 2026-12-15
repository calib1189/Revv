import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getMediaById, publicMediaUrl } from "@/lib/db/media";
import {
  ensureDailyChallenge,
  listPastDailyChallenges,
  getDailyVoteTotal,
  getMyDailyEntryVotes,
  getMyDailyVote,
  listDailySubmissions,
  type DailyChallenge,
} from "@/lib/db/daily";
import { closingWords, dailyDateKey, isChallengeOpen } from "@/lib/daily/day";
import { dailyNumber, formatDayLong } from "@/lib/daily/format";
import { coinsPrizeLabel, isBoostedDay, prizeShort, winnerPoints, winnerTakes } from "@/lib/daily/prize";
import { composeDailyEntries, listGaragePhotos } from "@/lib/daily/compose";
import { loadChallengeResults, type ChallengeResults } from "@/lib/daily/results";
import { settleDueDailyChallenges } from "@/lib/daily/settle";
import { ChallengeHero } from "@/features/daily/challenge-hero";
import { MyEntry } from "@/features/daily/my-entry";
import { EntriesGallery } from "@/features/daily/entries-gallery";
import { ResultsPodium } from "@/features/daily/results-podium";
import { DailyProgress, RideEntryCard, type TodayProgress } from "@/features/daily/daily-progress";
import { listStreakDays, streakFrom } from "@/lib/daily/streak-days";
import { streakRepairOffer, type RepairOffer } from "@/lib/streak/repair";
import { getPointsBalance } from "@/lib/db/points";
import { loadReadyChest } from "@/lib/streak/ready-chest";
import { rewardDailyActivity } from "@/lib/daily/rewards";
import { getOrCreateRideRound } from "@/lib/daily/ride-server";
import { getBattlesByDate, getMyBattleVote } from "@/lib/db/battles";
import type { Streak } from "@/lib/daily/streak";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionTitle } from "@/components/ui/grouped-list";
import { CameraIcon, FlagIcon, ChevronRightIcon } from "@/components/ui/icons";
import { DailyEmpty } from "@/features/daily/daily-empty";

/** The Sorza Daily screen: today's challenge with its countdown, your
 * entry, today's entries to vote on, and yesterday's results. */
export async function DailyPageContent() {
  const today = dailyDateKey();
  let challenge: DailyChallenge;
  try {
    challenge = await ensureDailyChallenge(today);
  } catch {
    return (
      <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <PageHeader title="Sorza Daily" className="mb-5" />
        <EmptyState
          card
          icon={<FlagIcon />}
          title="Sorza Daily is almost ready"
          body="Today's challenge will show up here soon."
        />
      </div>
    );
  }

  // Results appear even if the hourly job is running late.
  await settleDueDailyChallenges().catch(() => undefined);

  const supabase = await createClient();
  const user = await getCurrentUser();
  const isOpen = isChallengeOpen(challenge);

  const [submissions, voteTotal, myVote, myEntryVotes, garage, cover, yesterday, sponsorLogo] = await Promise.all([
    listDailySubmissions(supabase, challenge.id),
    getDailyVoteTotal(supabase, challenge.id).catch(() => 0),
    user ? getMyDailyVote(supabase, challenge.id, user.id).catch(() => null) : null,
    user ? getMyDailyEntryVotes(supabase, challenge.id).catch(() => 0) : 0,
    user ? listGaragePhotos(supabase, user.id).catch(() => ({ cars: [], photos: [] })) : { cars: [], photos: [] },
    challenge.cover_media_id ? getMediaById(supabase, challenge.cover_media_id).catch(() => null) : null,
    // The one before today's challenge, which may have started days ago
    // (a contest stretched over a weekend has no rows for the days after
    // its start, so "the day before" would miss it).
    listPastDailyChallenges(supabase, challenge.challenge_date, 1)
      .then((rows) => rows.find((c) => !isChallengeOpen(c)) ?? null)
      .catch(() => null),
    challenge.sponsor_logo_media_id ? getMediaById(supabase, challenge.sponsor_logo_media_id).catch(() => null) : null,
  ]);
  const entries = await composeDailyEntries(supabase, submissions);
  const myEntry = user ? (entries.find((e) => e.userId === user.id) ?? null) : null;
  // Your own entry sits in its own card; everyone else's are the ones to vote on.
  const others = entries.filter((e) => e.userId !== user?.id);

  // Your own day: streak, points, today's checklist and Rate the Ride.
  let personal: {
    streak: Streak;
    readyChest: { chestDate: string; username: string; avatarUrl: string | null } | null;
    repairOffer: RepairOffer | null;
    points: number;
    today: TodayProgress;
    ride: { total: number; rated: number };
  } | null = null;
  if (user) {
    personal = await loadPersonalDaily(supabase, user.id, today, {
      entered: Boolean(myEntry),
      voted: Boolean(myVote),
    }).catch(() => null);
  }

  let yesterdayResults: ChallengeResults | null = null;
  if (yesterday) {
    yesterdayResults = await loadChallengeResults(supabase, yesterday).catch(() => null);
  }

  const loginHref = `/login?next=${encodeURIComponent("/daily")}`;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      <PageHeader eyebrow={formatDayLong(today)} title="Sorza Daily" className="mb-5" />

      {/* Today's challenge */}
      <div id="daily-challenge" className="scroll-mt-20">
      <ChallengeHero
        icon={challenge.icon}
        coverUrl={cover ? publicMediaUrl(supabase, cover.storage_path) : null}
        title={challenge.title}
        description={challenge.description}
        endsAt={challenge.ends_at}
        isOpen={isOpen}
        number={dailyNumber(challenge.challenge_date)}
        sponsor={
          challenge.sponsor_name
            ? {
                name: challenge.sponsor_name,
                url: challenge.sponsor_url ?? null,
                logoUrl: sponsorLogo ? publicMediaUrl(supabase, sponsorLogo.storage_path) : null,
              }
            : null
        }
        prize={challenge.prize ?? null}
        prizePoints={winnerPoints(challenge)}
        boosted={isBoostedDay(challenge)}
        coinsLabel={coinsPrizeLabel(challenge)}
        stats={[
          { label: "Entries", value: entries.length.toLocaleString() },
          { label: "Votes", value: voteTotal.toLocaleString() },
          {
            label: "Winner",
            value: coinsPrizeLabel(challenge) ? prizeShort(challenge) : `+${winnerPoints(challenge).toLocaleString()} Coins`,
            accent: true,
          },
        ]}
      >
        <MyEntry
          userId={user?.id ?? null}
          isOpen={isOpen}
          entry={myEntry}
          entryVotes={myEntryVotes}
          garage={garage}
          loginHref={loginHref}
          challengeTitle={challenge.title}
          prize={isBoostedDay(challenge) || challenge.prize ? winnerTakes(challenge) : null}
          deadline={closingWords(challenge.ends_at).by}
        />
      </ChallengeHero>
      </div>

      {personal && (
        <section className="mt-6 flex flex-col gap-2.5">
          <DailyProgress
            streak={personal.streak}
            readyChest={personal.readyChest}
            repairOffer={personal.repairOffer}
            points={personal.points}
          />
          <RideEntryCard total={personal.ride.total} rated={personal.ride.rated} />
        </section>
      )}

      {/* Today's entries */}
      <section id="daily-vote" className="mt-9 scroll-mt-20">
        <SectionTitle>Vote</SectionTitle>
        <p className="-mt-1 mb-3 px-1 text-[0.8125rem] leading-relaxed text-muted">
          One vote each. Tap again to take it back. Vote counts are revealed when the challenge ends.
        </p>
        {others.length === 0 ? (
          myEntry ? (
            <DailyEmpty
              icon={<CameraIcon />}
              title="You're the first one in"
              body="Entries from everyone else show up here to vote on."
            />
          ) : (
            <DailyEmpty icon={<CameraIcon />} title="No entries yet" body="The first one sets the bar." />
          )
        ) : (
          <EntriesGallery
            entries={others}
            viewerId={user?.id ?? null}
            initialVote={myVote?.submission_id ?? null}
            isOpen={isOpen}
            loginHref={loginHref}
          />
        )}
      </section>

      {/* Yesterday's results */}
      {yesterday && yesterdayResults && (
        <section className="mt-9">
          <SectionTitle
            action={
              <Link href="/daily/results" className="flex items-center gap-0.5 text-accent">
                Past results
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </Link>
            }
          >
            Yesterday
          </SectionTitle>
          <p className="-mt-1 mb-3 px-1 text-[0.8125rem] text-muted">{yesterday.title}</p>
          <ResultsPodium
            podium={yesterdayResults.podium}
            entryCount={yesterdayResults.entryCount}
            voteTotal={yesterdayResults.voteTotal}
            hideEntryVotes={coinsPrizeLabel(yesterday) !== null}
          />
        </section>
      )}

      <p className="mt-12 px-1 text-[0.6875rem] leading-relaxed text-muted/80">
        A new challenge starts every day at midnight Central time. Winners are decided by community votes; a tie
        for first splits the prize. Prizes are SORZA Coins and badges inside SORZA only. Apple is not a sponsor of, and is not
        involved in, Sorza Daily.
      </p>
    </div>
  );
}

async function loadPersonalDaily(
  supabase: SupabaseClient<Database>,
  userId: string,
  today: string,
  live: { entered: boolean; voted: boolean },
) {
  // Being here is opening the app: count the day for the streak and draw
  // its garage first (once a day; best-effort, never throws).
  await rewardDailyActivity(userId, today, "opened");
  const [streakDays, points, round, readyChest, battles] = await Promise.all([
    listStreakDays(supabase, userId),
    getPointsBalance(supabase, userId).catch(() => 0),
    getOrCreateRideRound(userId, today).catch(() => [] as string[]),
    loadReadyChest(supabase, userId),
    getBattlesByDate(supabase, today).catch(() => []),
  ]);
  // A vote in any of the day's battles counts.
  const battleVotes = await Promise.all(battles.map((b) => getMyBattleVote(supabase, b.id, userId).catch(() => null)));
  const { data: myRideRatings } = round.length
    ? await supabase.from("peer_ratings").select("vehicle_id").eq("rater_id", userId).in("vehicle_id", round)
    : { data: [] as { vehicle_id: string }[] };
  const rated = (myRideRatings ?? []).length;
  // Today's ticks come from what's really there (your entry, your vote,
  // your ratings), not only from the activity log, which is written just
  // after the response.
  const todayProgress: TodayProgress = {
    entered: live.entered,
    voted: live.voted,
    ratedRides: round.length > 0 && rated >= round.length,
    rideTotal: round.length,
    battleOpen: battles.some((b) => Date.parse(b.ends_at) > Date.now()),
    battleVoted: battleVotes.some(Boolean),
  };
  const days = { ...streakDays, active: [...streakDays.active] };
  if (todayProgress.entered || todayProgress.voted || todayProgress.ratedRides || todayProgress.battleVoted) {
    days.active.push(today);
  }
  return {
    streak: streakFrom(days, today),
    repairOffer: streakRepairOffer(days, today, streakDays.lastRepairKey),
    readyChest,
    points,
    today: todayProgress,
    ride: { total: round.length, rated },
  };
}
