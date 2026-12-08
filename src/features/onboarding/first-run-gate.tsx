import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId, listTakenUsernames } from "@/lib/db/profiles";
import { getTutorialProgress } from "@/lib/db/tutorial-progress";
import { tutorialStartStep } from "@/lib/tutorial/steps";
import { isPlaceholderUsername, suggestUsernameBases, usernameCandidates } from "@/lib/validation/username";
import { TutorialHost } from "@/features/tutorial/tutorial-host";
import { ChooseUsernameScreen } from "@/features/onboarding/choose-username-screen";
import { InvitePromo } from "@/features/invites/invite-promo";
import { hasSeenAnnouncement } from "@/lib/db/announcement-views";
import { INVITE_ANNOUNCEMENT, isAnnouncementAgeReady } from "@/lib/announcements";
import { loadDailyBoost } from "@/lib/daily/boost";
import { DailyBoostPromo } from "@/features/daily/daily-boost-promo";
import { PushPrompt } from "@/features/push/push-prompt";
import { loadAnnouncementPopup } from "@/features/announcements/load-announcement";
import { AnnouncementPopup } from "@/features/announcements/announcement-popup";
import { ShareBonusPromo } from "@/features/promo/share-bonus-promo";
import { isShareBonusLive, SHARE_BONUS } from "@/lib/promo/share-bonus";
import { getLatestShareProof } from "@/lib/db/share-proofs";
import { InviteChallengePromo } from "@/features/promo/invite-challenge-promo";
import { INVITE_CHALLENGE, inviteChallengeLastDay, isInviteChallengeLive } from "@/lib/promo/invite-challenge";
import { hasAdminGrant } from "@/lib/db/points";
import { invitePath } from "@/lib/invites/tiers";
import { SITE_URL } from "@/lib/site-url";

/** A free username built from what Google or Apple shared, or null. */
async function suggestFreeUsername(supabase: SupabaseClient<Database>, user: User): Promise<string | null> {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const fullName = typeof meta?.full_name === "string" ? meta.full_name : typeof meta?.name === "string" ? meta.name : null;
  const candidates = usernameCandidates(suggestUsernameBases({ fullName, email: user.email }));
  if (candidates.length === 0) return null;
  const taken = await listTakenUsernames(supabase, candidates);
  return candidates.find((name) => !taken.has(name)) ?? null;
}

/**
 * What a signed-in person sees before the app on first run, mounted once
 * by the root layout inside Suspense so these reads never hold up the
 * page:
 *
 * 1. Accounts still on the automatic "user_…" name (every Google and
 *    Apple signup) must pick a real username. It used to be an optional
 *    box on /welcome that most people skipped, which left them unfindable
 *    and unrecognisable in the feed.
 * 2. After that, the first-time walkthrough.
 * 3. Once that's done, a running pop-up post from SORZA they haven't
 *    seen yet (0137); else, while it runs, the invite challenge
 *    (lib/promo/invite-challenge) once; else, while it runs, the Share SORZA offer
 *    (lib/promo/share-bonus) once; else a prize day's takeover (the Daily winner gets more
 *    points than usual) once that day, if they haven't entered; else a
 *    one-time announcement (the invite program) for accounts at least a
 *    day old; else, in the iPhone app with notifications off, the
 *    one-time sheet to turn them on. Never two at once.
 *
 * Only for confirmed accounts (only they can save either), and nothing is
 * shown when the reads fail, so neither can end up on every launch.
 */
export async function FirstRunGate({ user }: { user: User }) {
  if (!user.email_confirmed_at) return null;
  const supabase = await createClient();

  const [profile, startStep] = await Promise.all([
    getProfileByUserId(supabase, user.id).catch(() => null),
    getTutorialProgress(supabase, user.id)
      .then(tutorialStartStep)
      .catch(() => null),
  ]);

  if (profile && isPlaceholderUsername(profile.username)) {
    const suggestion = await suggestFreeUsername(supabase, user).catch(() => null);
    return <ChooseUsernameScreen suggestion={suggestion} />;
  }
  // A pop-up post from SORZA (0137) comes first: it's the one thing here
  // written for this moment, and it only ever shows once.
  const popup = startStep === null && profile ? await loadAnnouncementPopup(supabase, profile.id) : null;
  if (popup) {
    return (
      <>
        <TutorialHost startStep={startStep} />
        <AnnouncementPopup data={popup} />
      </>
    );
  }
  if (startStep === null && profile && (await shouldShowInviteChallenge(supabase, profile.id))) {
    return (
      <>
        <TutorialHost startStep={startStep} />
        <InviteChallengePromo
          url={`${SITE_URL}${invitePath(profile.username)}`}
          username={profile.username}
          lastDay={inviteChallengeLastDay()}
        />
      </>
    );
  }
  if (startStep === null && profile && (await shouldShowShareBonus(supabase, profile.id, profile.created_at))) {
    return (
      <>
        <TutorialHost startStep={startStep} />
        <ShareBonusPromo />
      </>
    );
  }
  const boost = startStep === null && profile ? await loadDailyBoost(supabase, profile.id) : null;
  if (boost) {
    return (
      <>
        <TutorialHost startStep={startStep} />
        <DailyBoostPromo boost={boost} />
      </>
    );
  }
  if (startStep === null && profile && (await shouldShowInvitePromo(supabase, profile.id, profile.created_at))) {
    return (
      <>
        <TutorialHost startStep={startStep} />
        <InvitePromo />
      </>
    );
  }
  return (
    <>
      <TutorialHost startStep={startStep} />
      {startStep === null && profile && <PushPrompt accountCreatedAt={profile.created_at} />}
    </>
  );
}

/** Not yet seen on any device. False when it can't be read (before 0122),
 * so a failed read never shows it on every launch. */
async function shouldShowInvitePromo(
  supabase: SupabaseClient<Database>,
  userId: string,
  createdAt: string,
): Promise<boolean> {
  if (!isAnnouncementAgeReady(createdAt, Date.now())) return false;
  return hasSeenAnnouncement(supabase, userId, INVITE_ANNOUNCEMENT).then(
    (seen) => !seen,
    () => false,
  );
}

/** While the challenge runs, once per account, unless they've already
 * earned it. Any account age: new people can invite too. False when it
 * can't be read, so a failed read never shows it on every launch. */
async function shouldShowInviteChallenge(supabase: SupabaseClient<Database>, userId: string): Promise<boolean> {
  if (!isInviteChallengeLive(new Date())) return false;
  return Promise.all([hasSeenAnnouncement(supabase, userId, INVITE_CHALLENGE.id), hasAdminGrant(supabase, userId, INVITE_CHALLENGE.id)]).then(
    ([seen, done]) => !seen && !done,
    () => false,
  );
}

/** While the offer runs, once per account a day or more old. False when
 * it can't be read, so a failed read never shows it on every launch. */
async function shouldShowShareBonus(
  supabase: SupabaseClient<Database>,
  userId: string,
  createdAt: string,
): Promise<boolean> {
  const now = Date.now();
  if (!isShareBonusLive(new Date(now)) || !isAnnouncementAgeReady(createdAt, now)) return false;
  // Reading their proof also checks 0146 has run: until it has, the page
  // can't take proof, so the pop-up waits.
  return Promise.all([hasSeenAnnouncement(supabase, userId, SHARE_BONUS.id), getLatestShareProof(supabase, userId)]).then(
    ([seen, proof]) => !seen && proof === null,
    () => false,
  );
}
