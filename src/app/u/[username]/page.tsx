import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, profileDescription } from "@/lib/seo/site";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId, getProfileByUsername } from "@/lib/db/profiles";
import { getFollowerCount, getFollowingCount, isFollowing } from "@/lib/db/follows";
import { isBlocking } from "@/lib/db/blocks";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { listPostsByAuthor } from "@/lib/db/posts";
import { listSavedPosts } from "@/lib/db/saves";
import { RecordVisit } from "@/features/studio/record-visit";
import { listLikedPosts, getLikeCountsForPosts } from "@/lib/db/likes";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listActiveBuildsByVehicleIds } from "@/lib/db/builds";
import { composeThumbnails } from "@/lib/feed/compose-thumbnails";
import { Avatar } from "@/features/feed/avatar";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { RankFrame } from "@/features/garage/rank-frame";
import { StoryRing } from "@/features/stories/story-ring";
import { loadStoryRings, type RingState } from "@/lib/stories/load";
import { ProfileMoreMenu } from "@/features/profile/profile-more-menu";
import { rankForScore, RANK_LABELS, tierColorVar } from "@/lib/rating/rank";
import { ProfileTabs } from "@/features/profile/profile-tabs";
import { checkAndUnlockAchievements } from "@/lib/achievements/unlock";
import { listUnlockedAchievements } from "@/lib/db/user-achievements";
import { AchievementUnlockToast } from "@/features/achievements/achievement-unlock-toast";
import { ProfileShowcase } from "@/features/achievements/achievement-showcase";
import { ProfileLinks } from "@/features/profile/profile-links";
import { getPrimaryCrewForUser } from "@/lib/db/crew-stats";
import { CrewTag } from "@/features/crews/crew-look";
import { FollowButton } from "@/features/profile/follow-button";
import { BlockButton } from "@/features/profile/block-button";
import { GrantVerifiedButton } from "@/features/admin/grant-verified-button";
import { SendCoinsButton } from "@/features/admin/send-coins-button";
import { ReportButton } from "@/features/feed/report-button";
import { MessageButton } from "@/features/messages/message-button";
import { getStoreItem } from "@/lib/store/catalog";
import { getPointsBalance } from "@/lib/db/points";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PointsIcon } from "@/components/ui/points-icon";
import { ProfileShareButton } from "@/features/profile/profile-share-button";
import { SettingsIcon, PersonPlusIcon } from "@/components/ui/icons";
import { VerifiedSeal } from "@/features/profile/verified-credential";
import { AccountSwitcherButton } from "@/features/auth/account-switcher";
import { listOtherAccounts } from "@/features/auth/other-accounts";

/** A profile's search result and link preview: their name, their cars
 * and their best real score (lib/seo/site). */
export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const supabase = await createClient();
  const profile = await getProfileByUsername(supabase, username).catch(() => null);
  if (!profile) return {};
  const vehicles = await listVehiclesByOwner(supabase, profile.id).catch(() => []);
  const builds = await listActiveBuildsByVehicleIds(supabase, vehicles.map((v) => v.id)).catch(() => new Map());
  const scores = vehicles.map((v) => builds.get(v.id)?.score ?? null).filter((s): s is number => s != null);
  const description = profileDescription({
    username: profile.username,
    displayName: profile.display_name,
    carNames: vehicles.map((v) => [v.year, v.make, v.model].filter(Boolean).join(" ")),
    bestScore: scores.length > 0 ? Math.max(...scores) : null,
  });
  const title = profile.display_name ? `${profile.display_name} (@${profile.username})` : `@${profile.username}`;
  return {
    title,
    description,
    alternates: { canonical: `/u/${profile.username}` },
    openGraph: { title, description, type: "profile", url: `/u/${profile.username}`, images: [DEFAULT_OG_IMAGE] },
    twitter: { title, description },
    // A banned account stays reachable by link but isn't promoted.
    ...(profile.is_banned ? { robots: { index: false } } : {}),
  };
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  /** `from` is set to a post id when this profile was reached via a
   * post's author link (see swipe-slide.tsx / post-card.tsx) — lets
   * Creator Studio attribute a profile visit back to the post that
   * drove it. Never present for a direct link, search, or typing a
   * username, which is a real "unknown source", not an error. */
  searchParams: Promise<{ from?: string }>;
}) {
  const { username } = await params;
  const { from: sourcePostId } = await searchParams;
  const supabase = await createClient();

  const [profile, currentUser] = await Promise.all([
    getProfileByUsername(supabase, username),
    getCurrentUser(),
  ]);
  if (!profile) notFound();

  const isOwnProfile = currentUser?.id === profile.id;

  // A visit from a post counts toward its Creator Studio stats. Recorded
  // by the page once it's on screen (RecordVisit below), not here: the
  // feed preloads this page, and a preload isn't a visit. Skipped for a
  // logged-out viewer (no visitor_id to attribute it to) and for the
  // owner viewing their own profile.
  const countVisit = Boolean(sourcePostId && currentUser && !isOwnProfile);

  const [followerCount, followingCount, following, amBlocking, vehicles, posts, viewerIsAdmin] =
    await Promise.all([
      getFollowerCount(supabase, profile.id),
      getFollowingCount(supabase, profile.id),
      currentUser && !isOwnProfile
        ? isFollowing(supabase, currentUser.id, profile.id)
        : Promise.resolve(false),
      currentUser && !isOwnProfile
        ? isBlocking(supabase, currentUser.id, profile.id)
        : Promise.resolve(false),
      listVehiclesByOwner(supabase, profile.id),
      listPostsByAuthor(supabase, profile.id),
      // Only decides whether the verified-badge control shows in the ⋯
      // menu; granting it is checked again server-side.
      currentUser && !isOwnProfile
        ? getProfileByUserId(supabase, currentUser.id)
            .then((viewer) => Boolean(viewer?.is_admin))
            .catch(() => false)
        : Promise.resolve(false),
    ]);

  const heroIds = vehicles
    .map((v) => v.hero_media_id)
    .filter((id): id is string => Boolean(id));
  const avatarIds = profile.avatar_media_id ? [profile.avatar_media_id] : [];
  const [heroMedia, activeBuildByVehicle, avatarMedia, storyRings, primaryCrew] = await Promise.all([
    getMediaByIds(supabase, heroIds),
    listActiveBuildsByVehicleIds(supabase, vehicles.map((v) => v.id)),
    getMediaByIds(supabase, avatarIds),
    // Best-effort: no ring rather than no profile.
    amBlocking
      ? Promise.resolve(new Map<string, RingState>())
      : loadStoryRings(supabase, currentUser?.id ?? null, [profile.id]).catch(() => new Map<string, RingState>()),
    getPrimaryCrewForUser(supabase, profile.id).catch(() => null),
  ]);
  const storyRing = storyRings.get(profile.id) ?? null;
  const heroUrlById = new Map(
    heroMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );
  const avatarUrl = avatarMedia[0] ? publicMediaUrl(supabase, avatarMedia[0].storage_path) : null;

  const bestRatingScore = vehicles.reduce<number | null>((best, v) => {
    const score = activeBuildByVehicle.get(v.id)?.score ?? null;
    if (score == null) return best;
    return best == null || score > best ? score : best;
  }, null);

  const [savedPosts, likedPosts] = isOwnProfile
    ? await Promise.all([
        listSavedPosts(supabase, profile.id),
        listLikedPosts(supabase, profile.id),
      ])
    : [[], []];

  const [postThumbnails, savedThumbnails, likedThumbnails, likeCountsByPost] = await Promise.all([
    composeThumbnails(supabase, posts),
    composeThumbnails(supabase, savedPosts),
    composeThumbnails(supabase, likedPosts),
    getLikeCountsForPosts(supabase, posts.map((p) => p.id)),
  ]);
  const totalLikes = [...likeCountsByPost.values()].reduce((sum, n) => sum + n, 0);

  // Only the owner's own visit triggers a check (see garage-page-content.tsx
  // for the other trigger point) — a stranger viewing this profile
  // shouldn't run the full stats-gathering query on the owner's behalf.
  // The trophy case itself (below) is still fully public regardless.
  //
  // Degrade gracefully if the achievements migration hasn't been applied
  // yet — every profile page runs this on every visit (any viewer, not
  // just the owner), so an unhandled error here would take down every
  // profile in the app, not just the trophy case tab.
  let unlockedAtById = new Map<string, string>();
  // Only built for the owner — a visitor never gets a claim button on a
  // stranger's unclaimed points, so there's no reason to hand them this
  // data at all (see achievements-grid.tsx's canClaim check).
  let claimedAtById: Map<string, string> | undefined;
  try {
    // The owner's own check for newly earned achievements streams in
    // after the page (OwnAchievementCheck below): it's a few dozen
    // queries and shouldn't hold the profile up.
    const unlockedAchievements = await listUnlockedAchievements(supabase, profile.id);
    unlockedAtById = new Map(unlockedAchievements.map((a) => [a.achievement_id, a.unlocked_at]));
    if (isOwnProfile) {
      claimedAtById = new Map(
        unlockedAchievements
          .filter((a) => a.claimed_at != null)
          .map((a) => [a.achievement_id, a.claimed_at as string]),
      );
    }
  } catch (err) {
    console.error("Achievements check failed:", err);
  }

  // Best-effort, same reasoning as the achievements try/catch above — a
  // not-yet-migrated points_ledger shouldn't take down the whole
  // profile. Only fetched for the owner; a visitor's Shop link doesn't
  // need to know a stranger's balance.
  let pointsBalance = 0;
  if (isOwnProfile) {
    try {
      pointsBalance = await getPointsBalance(supabase, profile.id);
    } catch (err) {
      console.error("Points balance fetch failed:", err);
    }
  }

  // Equipped store cosmetics — every one of these is optional and
  // simply renders as "nothing equipped" (the default look) if the
  // profile's equipped_* column is null or names an item no longer in
  // the catalog, same graceful-fallback spirit as the migration guards
  // above.
  const nameColorItem = profile.equipped_name_color
    ? getStoreItem(profile.equipped_name_color)
    : undefined;
  const backgroundItem = profile.equipped_profile_background
    ? getStoreItem(profile.equipped_profile_background)
    : undefined;
  const frameItem = profile.equipped_showcase_frame
    ? getStoreItem(profile.equipped_showcase_frame)
    : undefined;
  const vehicleNameColorItem = profile.equipped_vehicle_name_color
    ? getStoreItem(profile.equipped_vehicle_name_color)
    : undefined;
  const nameIsGradient = nameColorItem?.value.includes("gradient") ?? false;
  const displayName = profile.display_name || `@${profile.username}`;
  const bestTier = bestRatingScore != null ? rankForScore(bestRatingScore) : null;
  const BestTierIcon = bestTier ? RANK_MATERIAL_ICONS[bestTier] : null;

  // The other accounts signed in on this device, for the switcher at the
  // top of your own profile. Never fails the page: worst case it shows
  // just this account and Add account.
  const otherAccounts = isOwnProfile ? await listOtherAccounts(supabase, profile.id) : null;

  const actionButtonClass = "h-10 w-full px-3 py-0 text-[0.9375rem] font-semibold";
  const ownProfileButtonClass =
    "pressable flex h-9 min-w-0 flex-1 items-center justify-center rounded-[10px] bg-fill text-[0.875rem] font-semibold text-foreground";
  const credential = {
    username: profile.username,
    isFounder: profile.is_founder,
    isOwnProfile,
  };

  return (
    <div className="relative w-full flex-1 overflow-x-clip">
      {countVisit && sourcePostId && <RecordVisit kind="profile" targetId={profile.id} sourcePostId={sourcePostId} />}
      {/* Equipped profile background as an ambient wash: full-bleed
          behind the whole top of the profile, dissolving into the page
          (.ambient-fade) instead of sitting in a box. Dimmed so the name
          and stats stay the foreground. */}
      {backgroundItem && (
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] sm:h-[460px]">
          <div
            className={`ambient-fade absolute inset-0 opacity-60 ${backgroundItem.effectClassName ?? ""}`}
            style={{ backgroundImage: backgroundItem.value }}
          />
        </div>
      )}

    <div className="relative mx-auto w-full max-w-2xl px-4 pb-16 pt-4 sm:px-6 sm:pt-8">
      {isOwnProfile && (
        <Suspense fallback={null}>
          <OwnAchievementCheck userId={profile.id} />
        </Suspense>
      )}

      {/* No z-index on the settings row: it only needs to sit above the
          ambient wash (an earlier sibling, so normal paint order already
          handles it). A z-10 tied the sticky top bar's own z-10 and,
          being later in the DOM, painted over the bar on scroll. */}
      {isOwnProfile && (
        <div className="relative mb-2 flex items-center justify-between gap-3">
          <AccountSwitcherButton
            current={{
              id: profile.id,
              username: profile.username,
              displayName: profile.display_name,
              avatarUrl,
            }}
            others={otherAccounts?.accounts ?? []}
            canAdd={otherAccounts?.canAdd ?? false}
          />
          <div className="flex items-center gap-2">
            {/* Shop lives up here with the other own-profile controls:
                the coin balance at a glance, one tap to spend it. */}
            <Link
              href="/store"
              aria-label={`Shop, ${pointsBalance} Coins`}
              className="pressable glass-raised elev-1 flex h-10 items-center gap-1.5 rounded-full pl-2 pr-3.5 text-foreground"
            >
              <PointsIcon className="h-[1.125rem] w-[1.125rem]" />
              <span className="numeral text-[0.875rem] font-semibold">{formatCompactNumber(pointsBalance)}</span>
            </Link>
            <Link
              href="/invite"
              aria-label="Invite friends"
              className="pressable glass-raised elev-1 flex h-10 w-10 items-center justify-center rounded-full text-foreground"
            >
              <PersonPlusIcon className="h-5 w-5" />
            </Link>
            <Link
              href="/settings"
              aria-label="Settings"
              className="pressable glass-raised elev-1 flex h-10 w-10 items-center justify-center rounded-full text-foreground"
            >
              <SettingsIcon className="h-5 w-5" />
            </Link>
          </div>
        </div>
      )}

      <header className={`animate-section-rise flex flex-col items-center text-center ${isOwnProfile ? "" : "mt-12"}`}>
        {/* The avatar wears its owner's rank ring — the exact animated
            tier border the car photos and feed avatars use (RankFrame:
            metal shine for Bronze–Platinum, spinning gem facets for
            Emerald–Ruby, starfield for Cosmic), so the profile photo
            reads as the same rank everywhere. Unrated profiles get a
            plain hairline. */}
        <StoryRing
          authorId={profile.id}
          state={storyRing}
          label={isOwnProfile ? "Your story" : `@${profile.username}'s story`}
          gap="var(--background)"
          width={3}
        >
          {bestRatingScore != null ? (
            <RankFrame
              score={bestRatingScore}
              hideBadge
              className="h-[124px] w-[124px] rounded-full"
            >
              <Avatar
                username={profile.username}
                avatarUrl={avatarUrl}
                className="h-full w-full text-4xl"
                priority
              />
            </RankFrame>
          ) : (
            <div className="rounded-full p-[3px] ring-1 ring-border">
              <Avatar
                username={profile.username}
                avatarUrl={avatarUrl}
                className="h-[118px] w-[118px] text-4xl"
                priority
              />
            </div>
          )}
        </StoryRing>

        <h1 className="mt-4 flex max-w-full items-center justify-center gap-1.5 text-[1.75rem] font-bold leading-tight tracking-[-0.025em]">
          {nameIsGradient ? (
            <span
              className={`truncate bg-clip-text text-transparent ${nameColorItem?.effectClassName ?? ""}`}
              style={{ backgroundImage: nameColorItem!.value }}
            >
              {displayName}
            </span>
          ) : (
            <span
              className={`truncate ${nameColorItem?.effectClassName ?? ""}`}
              style={nameColorItem ? { color: nameColorItem.value } : undefined}
            >
              {displayName}
            </span>
          )}
          {profile.is_verified && <VerifiedSeal {...credential} className="h-6 w-6" />}
        </h1>
        {/* One quiet line instead of a row of pills: who they are, then
            their best build's tier. The seal beside the name already
            opens what "verified" means, so it isn't repeated as a chip. */}
        {(profile.display_name || profile.is_founder) && (
          <p className="mt-0.5 max-w-full truncate text-[0.9375rem] text-muted">
            {profile.display_name && <>@{profile.username}</>}
            {profile.display_name && profile.is_founder && <span aria-hidden> · </span>}
            {profile.is_founder && <span className="text-foreground/80">Founder &amp; Owner</span>}
          </p>
        )}

        {bestTier && BestTierIcon && bestRatingScore != null && (
          <p className="mt-2.5 inline-flex items-center gap-1.5">
            <BestTierIcon className="h-[18px] w-[18px]" />
            <span className="micro-label" style={{ color: tierColorVar(bestTier) }}>
              {RANK_LABELS[bestTier]}
            </span>
            <span className="numeral text-[0.875rem] leading-none">{bestRatingScore.toFixed(2)}</span>
          </p>
        )}

        {primaryCrew && <CrewTag crew={primaryCrew.crew} logoUrl={primaryCrew.logoUrl} className="mt-2.5" />}

        <div className="mt-6 flex w-full max-w-sm items-stretch">
          {[
            {
              label: "Followers",
              value: formatCompactNumber(followerCount),
              href: `/u/${profile.username}/connections?tab=followers`,
            },
            {
              label: "Following",
              value: formatCompactNumber(followingCount),
              href: `/u/${profile.username}/connections?tab=following`,
            },
            { label: "Likes", value: formatCompactNumber(totalLikes), href: null },
          ].map((stat, i) => {
            const body = (
              <>
                <p className="numeral text-[1.375rem] leading-none">{stat.value}</p>
                <p className="mt-1.5 text-[0.75rem] font-medium text-muted">{stat.label}</p>
              </>
            );
            return (
              <div key={stat.label} className="flex min-w-0 flex-1 items-stretch">
                {i > 0 && <div className="my-1 w-px flex-shrink-0 bg-border" />}
                {stat.href ? (
                  <Link
                    href={stat.href}
                    className="pressable min-w-0 flex-1 rounded-[12px] py-1 transition-colors active:bg-foreground/[0.06]"
                  >
                    {body}
                  </Link>
                ) : (
                  <div className="min-w-0 flex-1 py-1">{body}</div>
                )}
              </div>
            );
          })}
        </div>

        {profile.bio && (
          <p className="mt-5 max-w-md whitespace-pre-wrap text-[0.9375rem] leading-relaxed">
            {profile.bio}
          </p>
        )}

        <ProfileLinks profile={profile} className="mt-4" />

        <ProfileShowcase
          achievementIds={profile.showcased_achievement_ids ?? []}
          frameClassName={frameItem?.value}
          className="mt-5 flex flex-wrap justify-center gap-2"
        />

        {isOwnProfile ? (
          /* Instagram's pair: two soft filled buttons that sit quietly
              under the bio rather than outlined pills competing with the
              name. Shop moved to the top row as the coin chip. */
          <div className="mt-6 flex w-full max-w-md gap-2">
            <Link href="/settings/profile" className={ownProfileButtonClass}>
              Edit profile
            </Link>
            <ProfileShareButton username={profile.username} className={ownProfileButtonClass} />
          </div>
        ) : currentUser ? (
          <div className="mt-6 w-full max-w-md">
            <ProfileMoreMenu
              actions={
                amBlocking ? (
                  <p className="flex h-10 min-w-0 flex-1 items-center justify-center text-[0.875rem] text-muted">
                    You blocked this account
                  </p>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <FollowButton
                        followeeId={profile.id}
                        followeeUsername={profile.username}
                        initialIsFollowing={following}
                        className={actionButtonClass}
                      />
                    </div>
                    <MessageButton
                      userId={profile.id}
                      wrapperClassName="min-w-0 flex-1"
                      className={actionButtonClass}
                    />
                  </>
                )
              }
              menu={
                <>
                  {viewerIsAdmin && (
                    <>
                      <GrantVerifiedButton
                        userId={profile.id}
                        username={profile.username}
                        initialIsVerified={profile.is_verified}
                      />
                      <div className="h-px w-full bg-border" />
                      <SendCoinsButton userId={profile.id} username={profile.username} />
                      <div className="h-px w-full bg-border" />
                    </>
                  )}
                  <BlockButton
                    targetUserId={profile.id}
                    targetUsername={profile.username}
                    initialIsBlocking={amBlocking}
                  />
                  <div className="h-px w-full bg-border" />
                  <ReportButton targetType="profile" targetId={profile.id} />
                </>
              }
            />
          </div>
        ) : null}
      </header>

      <ProfileTabs
        isOwnProfile={isOwnProfile}
        unlockedAtById={unlockedAtById}
        claimedAtById={claimedAtById}
        showcasedAchievementIds={profile.showcased_achievement_ids ?? []}
        posts={postThumbnails}
        savedPosts={isOwnProfile ? savedThumbnails : undefined}
        likedPosts={isOwnProfile ? likedThumbnails : undefined}
        vehicleNameColorValue={vehicleNameColorItem?.value}
        vehicleNameColorEffectClassName={vehicleNameColorItem?.effectClassName}
        vehicles={vehicles.map((vehicle) => ({
          vehicle,
          heroUrl: vehicle.hero_media_id
            ? (heroUrlById.get(vehicle.hero_media_id) ?? null)
            : null,
          ratingScore: activeBuildByVehicle.get(vehicle.id)?.score ?? null,
        }))}
      />
    </div>
    </div>
  );
}

/** Unlocks anything the owner has newly earned and celebrates it, after
 * the rest of their profile is on screen. */
async function OwnAchievementCheck({ userId }: { userId: string }) {
  const supabase = await createClient();
  const unlocked = await checkAndUnlockAchievements(supabase, userId).catch((err) => {
    console.error("Achievements check failed:", err);
    return [];
  });
  return <AchievementUnlockToast achievements={unlocked} />;
}
