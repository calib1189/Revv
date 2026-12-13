"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { cookies } from "next/headers";
import { requireConfirmedUser as requireUser } from "@/lib/auth/require-confirmed-user";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getMediaById } from "@/lib/db/media";
import { getVehicleById } from "@/lib/db/vehicles";
import { createAuditLog } from "@/lib/db/audit-logs";
import {
  castDailyVote,
  deleteDailySubmission,
  ensureDailyChallenge,
  getDailyChallengeById,
  getDailySubmissionById,
  getMyDailyVote,
  removeDailyVote,
  upsertDailySubmission,
  upsertScheduledChallenge,
  deleteScheduledChallenge,
} from "@/lib/db/daily";
import { closingWords, dailyDateKey, isChallengeOpen, isDateKey } from "@/lib/daily/day";
import { isChallengeIcon } from "@/lib/daily/rotation";
import { normalizeCaption, normalizeChallengeText, normalizeSponsor } from "@/lib/daily/validation";
import { rewardDailyActivity } from "@/lib/daily/rewards";
import { isBoostedDay, parseWinnerPoints, winnerTakes } from "@/lib/daily/prize";
import { isEntryId, PENDING_VOTE_COOKIE } from "@/lib/daily/pending-vote";
import { getProfilesByIds } from "@/lib/db/profiles";
import { markAnnouncementSeen } from "@/lib/db/announcement-views";
import { dailyBoostAnnouncement } from "@/lib/announcements";
import { notifyEntryVote } from "@/lib/daily/notify";
import { getOrCreateRideRound } from "@/lib/daily/ride-server";
import { compareToCommunity, type CommunityComparison } from "@/lib/daily/ride";
import { summarizeReviews } from "@/lib/shops/reviews";
import { listActiveBuildsByVehicleIds } from "@/lib/db/builds";
import { submitPeerRatingAction } from "@/features/garage/peer-rating-actions";

export interface DailyActionResult {
  error?: string;
}

/** Enters today's challenge, or replaces your entry. The database
 * enforces the deadline and ownership too (0103); these checks are only
 * here so each refusal comes back with the actual reason. */
export async function submitDailyEntryAction(input: {
  mediaId: string;
  vehicleId: string | null;
  caption: string;
}): Promise<DailyActionResult> {
  const caption = normalizeCaption(input.caption);
  if ("error" in caption) return { error: caption.error };
  if (!input.mediaId) return { error: "Pick a photo of your ride." };

  const { supabase, user } = await requireUser();

  const media = await getMediaById(supabase, input.mediaId).catch(() => null);
  if (!media || media.owner_id !== user.id || media.kind !== "image") {
    return { error: "Pick one of your own photos." };
  }
  if (input.vehicleId) {
    const vehicle = await getVehicleById(supabase, input.vehicleId).catch(() => null);
    if (!vehicle || vehicle.owner_id !== user.id) return { error: "Pick one of your own cars." };
  }

  let challengeId: string;
  // Activity counts on the Sorza day it happens, even in a challenge that
  // runs several days.
  const challengeDate = dailyDateKey();
  try {
    const challenge = await ensureDailyChallenge(challengeDate);
    challengeId = challenge.id;
  } catch {
    return { error: "Today's challenge isn't available right now. Try again in a moment." };
  }

  try {
    await upsertDailySubmission(supabase, {
      challengeId,
      userId: user.id,
      mediaId: input.mediaId,
      vehicleId: input.vehicleId,
      caption: caption.value,
    });
  } catch (err) {
    if ((err as { code?: string }).code === "42501") {
      return { error: "Couldn't enter. Today's challenge may have just closed." };
    }
    return { error: "Couldn't save your entry. Try again." };
  }

  after(() => rewardDailyActivity(user.id, challengeDate, "entered"));
  revalidatePath("/daily");
  return {};
}

export async function removeDailyEntryAction(submissionId: string): Promise<DailyActionResult> {
  const { supabase, user } = await requireUser();
  const submission = await getDailySubmissionById(supabase, submissionId).catch(() => null);
  if (!submission || submission.user_id !== user.id) return { error: "Couldn't find your entry." };

  try {
    await deleteDailySubmission(supabase, submissionId);
  } catch {
    return { error: "Couldn't remove your entry. Try again." };
  }
  revalidatePath("/daily");
  return {};
}

/** Admin: schedule a challenge for a date, or rewrite one that's already
 * scheduled (including one the weekday rotation created). A sponsor and
 * prize are optional; left blank it's an ordinary day. */
export async function scheduleDailyChallengeAction(input: {
  dateKey: string;
  title: string;
  description: string;
  icon: string;
  coverMediaId: string | null;
  sponsor: { name: string; url: string; logoMediaId: string | null; prize: string };
  /** Points for first place, as typed; blank is the usual amount. */
  winnerPoints?: string;
}): Promise<DailyActionResult> {
  if (!isDateKey(input.dateKey)) return { error: "Pick a date." };
  if (input.dateKey < dailyDateKey()) return { error: "That day has already finished." };
  if (!isChallengeIcon(input.icon)) return { error: "Pick a visual." };
  const text = normalizeChallengeText(input);
  if ("error" in text) return { error: text.error };
  const sponsor = normalizeSponsor(input.sponsor);
  if ("error" in sponsor) return { error: sponsor.error };
  const winner = parseWinnerPoints(input.winnerPoints ?? "");
  if ("error" in winner) return { error: winner.error };

  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Only admins can do that." };
  }

  const hasSponsor = Object.values(sponsor.value).some((v) => v !== null);
  try {
    await upsertScheduledChallenge(admin.supabase, {
      dateKey: input.dateKey,
      ...text.value,
      icon: input.icon,
      coverMediaId: input.coverMediaId,
      adminId: admin.userId,
      sponsor: sponsor.value,
      winnerPoints: winner.value,
    });
    await createAuditLog(admin.supabase, {
      actorId: admin.userId,
      action: "daily_challenge.scheduled",
      targetType: "daily_challenge",
      metadata: {
        dateKey: input.dateKey,
        title: text.value.title,
        sponsor: sponsor.value.name,
        prize: sponsor.value.prize,
        winnerPoints: winner.value,
      },
    }).catch(() => undefined);
  } catch {
    if (winner.value !== null) {
      return { error: "Couldn't save that challenge. Coins for the winner need migration 0128 applied first." };
    }
    return {
      error: hasSponsor
        ? "Couldn't save that challenge. Sponsors and prizes need migration 0109 applied first."
        : "Couldn't save that challenge. If this keeps happening, migration 0103 may not be applied yet.",
    };
  }

  revalidatePath("/admin/daily");
  revalidatePath("/daily");
  return {};
}

/** Admin: put a future day back on the weekday rotation. Today can't be
 * cleared: it's already running and may have entries. */
export async function clearDailyChallengeAction(dateKey: string): Promise<DailyActionResult> {
  if (!isDateKey(dateKey)) return { error: "Pick a date." };
  if (dateKey <= dailyDateKey()) return { error: "Today's challenge is already running, so it can't be cleared." };
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Only admins can do that." };
  }
  try {
    await deleteScheduledChallenge(admin.supabase, dateKey);
    await createAuditLog(admin.supabase, {
      actorId: admin.userId,
      action: "daily_challenge.cleared",
      targetType: "daily_challenge",
      metadata: { dateKey },
    }).catch(() => undefined);
  } catch {
    return { error: "Couldn't clear that day." };
  }
  revalidatePath("/admin/daily");
  return {};
}

/** Votes for an entry in today's challenge, or moves your vote to it.
 * Tapping the entry you already voted for takes the vote back. */
export async function voteForDailyEntryAction(submissionId: string): Promise<DailyActionResult & { voted?: boolean }> {
  const { supabase, user } = await requireUser();
  const submission = await getDailySubmissionById(supabase, submissionId).catch(() => null);
  if (!submission) return { error: "That entry was removed." };
  if (submission.user_id === user.id) return { error: "You can't vote for your own entry." };

  const challenge = await getDailyChallengeById(supabase, submission.challenge_id).catch(() => null);
  if (!challenge || !isChallengeOpen(challenge)) {
    return { error: "Voting has closed for this challenge." };
  }

  try {
    const current = await getMyDailyVote(supabase, challenge.id, user.id);
    if (current?.submission_id === submissionId) {
      await removeDailyVote(supabase, challenge.id, user.id);
      revalidatePath("/daily");
      revalidatePath(`/daily/entry/${submissionId}`);
      return { voted: false };
    }
    await castDailyVote(supabase, { challengeId: challenge.id, voterId: user.id, submissionId });
    after(async () => {
      await rewardDailyActivity(user.id, dailyDateKey(), "voted");
      await notifyEntryVote(submission.user_id);
    });
  } catch (err) {
    if ((err as { code?: string }).code === "42501") return { error: "Voting has closed for this challenge." };
    return { error: "Couldn't save your vote. Try again." };
  }

  revalidatePath("/daily");
  revalidatePath(`/daily/entry/${submissionId}`);
  return { voted: true };
}

export interface RideResult {
  error?: string;
  myStars?: number;
  /** Everyone's ratings including yours. */
  communityAverage?: number | null;
  communityCount?: number;
  distribution?: Record<1 | 2 | 3 | 4 | 5, number>;
  comparison?: CommunityComparison;
  aiScore?: number | null;
  roundComplete?: boolean;
}

/** Rates one of today's Rate the Ride cars. The rating itself goes
 * through the same peer-rating action the garage page uses (so the owner
 * hears about it and you can't rate your own); this adds the community
 * comparison and marks the round done once every car is rated. */
export async function rateRideAction(vehicleId: string, stars: number): Promise<RideResult> {
  const { supabase, user } = await requireUser();
  const today = dailyDateKey();

  let round: string[];
  try {
    round = await getOrCreateRideRound(user.id, today);
  } catch {
    return { error: "Couldn't load today's rides. Try again." };
  }
  if (!round.includes(vehicleId)) return { error: "That car isn't in today's rides." };

  const saved = await submitPeerRatingAction(vehicleId, stars);
  if (saved.error) return { error: saved.error };

  const [{ data: all }, builds] = await Promise.all([
    supabase.from("peer_ratings").select("rater_id, stars, vehicle_id").in("vehicle_id", round),
    listActiveBuildsByVehicleIds(supabase, [vehicleId]),
  ]);
  const ratings = all ?? [];
  const forCar = ratings.filter((r) => r.vehicle_id === vehicleId);
  const summary = summarizeReviews(forCar.map((r) => r.stars));
  const others = forCar.filter((r) => r.rater_id !== user.id).map((r) => r.stars);
  const othersAverage = others.length ? others.reduce((a, b) => a + b, 0) / others.length : null;
  const ratedInRound = new Set(ratings.filter((r) => r.rater_id === user.id).map((r) => r.vehicle_id));
  const roundComplete = round.every((id) => ratedInRound.has(id));

  if (roundComplete) after(() => rewardDailyActivity(user.id, today, "rated_rides"));

  return {
    myStars: stars,
    communityAverage: summary.average,
    communityCount: summary.count,
    distribution: summary.distribution,
    comparison: compareToCommunity(stars, othersAverage),
    aiScore: builds.get(vehicleId)?.ai_rating_score ?? null,
    roundComplete,
  };
}

/** The prize-day takeover showed; don't show it again today. */
export async function markDailyBoostSeenAction(dateKey: string, lastCall = false): Promise<void> {
  if (!isDateKey(dateKey)) return;
  try {
    const { supabase, user } = await requireUser();
    await markAnnouncementSeen(supabase, user.id, dailyBoostAnnouncement(dateKey, lastCall === true));
  } catch {
    // Worst case it shows once more on the next launch.
  }
}

/** Casts the vote a new member tapped on an entry's vote link before
 * they had an account (lib/daily/pending-vote.ts), now that they're in.
 * Waits, keeping the saved tap, while their email isn't confirmed yet;
 * never replaces a vote they already cast. Returns who it went to, so
 * the app can say so, or nothing if there was nothing to cast. */
export async function claimPendingVoteAction(): Promise<{ username?: string; prize?: string | null; deadline?: string }> {
  const jar = await cookies();
  const entryId = jar.get(PENDING_VOTE_COOKIE)?.value;
  if (!entryId) return {};
  if (!isEntryId(entryId)) {
    jar.delete(PENDING_VOTE_COOKIE);
    return {};
  }

  let session: Awaited<ReturnType<typeof requireUser>>;
  try {
    session = await requireUser();
  } catch {
    return {};
  }
  const { supabase, user } = session;
  jar.delete(PENDING_VOTE_COOKIE);

  try {
    const submission = await getDailySubmissionById(supabase, entryId);
    if (!submission || submission.user_id === user.id) return {};
    const challenge = await getDailyChallengeById(supabase, submission.challenge_id);
    if (!challenge || !isChallengeOpen(challenge)) return {};
    if (await getMyDailyVote(supabase, challenge.id, user.id)) return {};

    await castDailyVote(supabase, { challengeId: challenge.id, voterId: user.id, submissionId: submission.id });
    after(async () => {
      await rewardDailyActivity(user.id, dailyDateKey(), "voted");
      await notifyEntryVote(submission.user_id);
    });
    revalidatePath("/daily");
    revalidatePath(`/daily/entry/${submission.id}`);

    const [owner] = await getProfilesByIds(supabase, [submission.user_id]);
    return {
      username: owner?.username ?? "them",
      prize: isBoostedDay(challenge) || challenge.prize ? winnerTakes(challenge) : null,
      deadline: closingWords(challenge.ends_at).by,
    };
  } catch {
    return {};
  }
}
