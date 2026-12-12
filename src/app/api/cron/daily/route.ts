import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron/authorize";
import { ensureDailyChallenge } from "@/lib/db/daily";
import { dailyDateKey } from "@/lib/daily/day";
import { settleDueDailyChallenges } from "@/lib/daily/settle";
import { sendDueAnnouncements, sendDueDailyPushes, sendDueMiddayPrizePushes } from "@/lib/daily/notify";
import { sendDueRankPushes } from "@/features/leaderboard/notify-rank-drops";
import { sendDueSlipPushes } from "@/features/leaderboard/notify-score-slips";
import { sendDueOnboardingNudges } from "@/features/garage/notify-onboarding-nudges";
import { sendDueDropPushes } from "@/features/merch/notify-drop";
import { sendDuePostBonusPushes } from "@/features/promo/notify-post-bonus";
import { sendDueShareBonusPushes } from "@/features/promo/notify-share-bonus";
import { sendDueInviteChallengePushes } from "@/features/promo/notify-invite-challenge";
import { ensureTodayBattles, refundExpiredPriority, settleDueBattles } from "@/lib/battles/run";

// Settling plus a push fan-out; generous so a growing user base fits.
export const maxDuration = 60;

/** Sorza Daily's hourly job, called by Supabase pg_cron (0107). Every
 * step is safe to repeat: today's challenge is created only if missing,
 * a challenge is settled only once, and each push is claimed in
 * daily_push_log before it's sent. */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = await ensureDailyChallenge(dailyDateKey());
  const settled = await settleDueDailyChallenges();
  // A custom challenge's big announcement goes first: it takes the place
  // of that day's usual morning push, which then isn't sent.
  const announced = await sendDueAnnouncements(today).catch((err) => {
    console.error("sendDueAnnouncements failed:", err);
    return 0;
  });
  const middayPrize = await sendDueMiddayPrizePushes(today).catch((err) => {
    console.error("sendDueMiddayPrizePushes failed:", err);
    return 0;
  });
  const pushed = await sendDueDailyPushes(today);
  // Build Battle: settle what ended, then set today's. Never costs the
  // Daily; until 0131 runs both just fail here and log.
  const battlesSettled = await settleDueBattles().catch((err) => {
    console.error("settleDueBattles failed:", err);
    return 0;
  });
  const spotsRefunded = await refundExpiredPriority().catch((err) => {
    console.error("refundExpiredPriority failed:", err);
    return 0;
  });
  const battles = await ensureTodayBattles().catch((err) => {
    console.error("ensureTodayBattles failed:", err);
    return null;
  });
  // The afternoon pushes ride the same hourly run; none failing ever
  // costs the Daily, or the others.
  const [rankPushed, slipPushed, nudged, dropPushed, postBonusPushed, shareBonusPushed, inviteChallengePushed] = await Promise.all([
    sendDueRankPushes().catch((err) => {
      console.error("sendDueRankPushes failed:", err);
      return 0;
    }),
    sendDueSlipPushes().catch((err) => {
      console.error("sendDueSlipPushes failed:", err);
      return 0;
    }),
    sendDueOnboardingNudges().catch((err) => {
      console.error("sendDueOnboardingNudges failed:", err);
      return 0;
    }),
    sendDueDropPushes().catch((err) => {
      console.error("sendDueDropPushes failed:", err);
      return 0;
    }),
    sendDuePostBonusPushes().catch((err) => {
      console.error("sendDuePostBonusPushes failed:", err);
      return 0;
    }),
    sendDueShareBonusPushes().catch((err) => {
      console.error("sendDueShareBonusPushes failed:", err);
      return 0;
    }),
    sendDueInviteChallengePushes().catch((err) => {
      console.error("sendDueInviteChallengePushes failed:", err);
      return 0;
    }),
  ]);

  return NextResponse.json({
    challenge: today.challenge_date,
    settled: settled.map((s) => ({ date: s.challenge.challenge_date, placed: s.placements.length })),
    pushed,
    announced,
    middayPrize,
    battles: battles?.map((b) => b.id) ?? null,
    battlesSettled,
    spotsRefunded,
    rankPushed,
    slipPushed,
    nudged,
    dropPushed,
    postBonusPushed,
    shareBonusPushed,
    inviteChallengePushed,
  });
}
