import { getPrimaryCrewForUser } from "@/lib/db/crew-stats";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import {
  getVehicleById,
  listLeaderboardVehicleIds,
  listMainBoardVehicleIds,
  listVehicleIdsByCategory,
} from "@/lib/db/vehicles";
import { isOnMainBoard, VEHICLE_CATEGORY_LABELS, type VehicleCategory } from "@/lib/vehicles/category";
import { getProfileByUserId, getProfilesByIds } from "@/lib/db/profiles";
import { getStoreItem } from "@/lib/store/catalog";
import { getMediaById, getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listVehicleMedia } from "@/lib/db/vehicle-media";
import { ratedGalleryIds } from "@/lib/rating/rated-photos";
import { getActiveBuild, listAllRatingScores, pendingRatingFromBuild } from "@/lib/db/builds";
import { loadBattleRecord, loadSkipLineState } from "@/lib/battles/load";
import { BattleCarCard } from "@/features/battles/battle-car-card";
import { listBuildRatingHistory } from "@/lib/db/build-rating-history";
import { computeTopPercent } from "@/lib/rating/percentile";
import { computeRankPosition, type RankPosition } from "@/lib/rating/rank-position";
import { PeerRatingCard } from "@/features/garage/peer-rating-card";
import { getPeerRatingSummary, getMyPeerRating, getMyPeerRatingReason, listPeerRatingReasons } from "@/lib/db/peer-ratings";
import type { RatingReasonView } from "@/features/garage/peer-rating-card";
import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";
import { listBuildParts } from "@/lib/db/build-parts";
import { getPartsByIds } from "@/lib/db/parts";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { listFeedPosts, listVehicleVideos } from "@/lib/db/posts";
import { battleVideoChoice } from "@/lib/battles/battle-video";
import type { BattleVideoOptions } from "@/features/battles/battle-video-picker";
import { composeThumbnails } from "@/lib/feed/compose-thumbnails";
import { VehicleSpecs } from "@/features/garage/vehicle-specs";
import { CoverPhotoUploader } from "@/features/garage/cover-photo-uploader";
import { DeleteVehicleButton } from "@/features/garage/delete-vehicle-button";
import { ReportButton } from "@/features/feed/report-button";
import { LeaderboardStatus } from "@/features/garage/leaderboard-status";
import { VehicleShareButton } from "@/features/garage/vehicle-share-button";
import { VehicleHero } from "@/features/garage/vehicle-hero";
import { VisitorScorePanel } from "@/features/garage/visitor-score-panel";
import { DecalCard, DecalHeroButton } from "@/features/decals/decal-card";
import { PosterCard } from "@/features/posters/poster-card";
import { buildPosterOffer } from "@/lib/posters/offer";
import { postersEnabled } from "@/lib/posters/products";
import { decalsEnabled } from "@/lib/decals/printful";
import { DECAL_PRICE_CENTS, earnedDecalTier } from "@/lib/decals/eligibility";
import { buildShareText, formatScore } from "@/lib/rating/share-text";
import { VehicleTabs } from "@/features/garage/vehicle-tabs";
import { RateBuildPanel } from "@/features/garage/rate-build-panel";
import { GroupedList, GroupedRow, RowIcon, SectionTitle } from "@/components/ui/grouped-list";
import { EditIcon, WheelIcon } from "@/components/ui/icons";
import { CopyBuildButton } from "@/features/builds/copy-build-button";
import { calculateBudgetSummary } from "@/lib/builds/budget";
import { listMaintenanceForVehicle } from "@/lib/db/maintenance";
import { RecordVisit } from "@/features/studio/record-visit";
import { getPartClickCountsForBuildParts } from "@/lib/db/part-clicks";
import type { Metadata } from "next";
import { getPointsBalance, hasTikTokShareBonus } from "@/lib/db/points";
import { nextFreeRateAt, rerateCost } from "@/lib/rating/rerate";
import { vehicleKind } from "@/lib/vehicles/category";
import { getFollowingCount } from "@/lib/db/follows";
import { listSuggestedFollows } from "@/lib/ranking/suggested-follows";
import { SuggestedFollowsRow } from "@/features/friends/suggested-follows-row";

/** Following this many people, an owner stops being shown suggestions
 * under their score. */
const FOLLOWING_ENOUGH = 5;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ vehicleId: string }>;
}): Promise<Metadata> {
  const { vehicleId } = await params;
  const supabase = await createClient();
  const [vehicle, score] = await Promise.all([
    getVehicleById(supabase, vehicleId),
    getActiveBuild(supabase, vehicleId)
      .then((build) => build?.score ?? null)
      .catch(() => null),
  ]);
  if (!vehicle) return {};

  const carName = [vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ");
  // Searches are for the car ("2004 Subaru WRX STI build"), so the full
  // name is in the title even when the owner gave it a nickname.
  const title = vehicle.nickname ? `${vehicle.nickname}: ${carName} Build` : `${carName} Build`;
  // The score is the hook in a link preview, so it leads the description.
  const description =
    score != null
      ? `${carName} · SORZA score ${formatScore(score)} out of 100. See the photos and mods, then rate your own build on SORZA.`
      : `${carName} build on SORZA: photos, mods and its AI build score. Rate your own car on SORZA.`;

  return {
    title,
    description,
    alternates: { canonical: `/garage/${vehicle.id}` },
    openGraph: {
      title,
      description,
      type: "website",
    },
    // Large card on X/iMessage-style previews, so the photo and score show.
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function VehiclePage({
  params,
  searchParams,
}: {
  params: Promise<{ vehicleId: string }>;
  /** `from` is set to a post id when this vehicle was reached via a
   * post's tagged-vehicle link (see swipe-slide.tsx / post-card.tsx) —
   * lets Creator Studio attribute a garage visit back to the post that
   * drove it. Never present for a direct link or a garage-grid browse,
   * which is a real "unknown source", not an error. */
  searchParams: Promise<{ from?: string; decal?: string; poster?: string; score?: string }>;
}) {
  const { vehicleId } = await params;
  const { from: sourcePostId, decal: decalParam, poster: posterParam, score: scoreParam } = await searchParams;
  const supabase = await createClient();

  // Everything below is loaded in as few round trips as the data allows:
  // the car, the viewer and the build first, then every independent
  // query at once. (They used to run one after another, ~20 deep, which
  // was most of the time this page took to open.)
  const [vehicle, user, activeBuild] = await Promise.all([
    getVehicleById(supabase, vehicleId),
    getCurrentUser(),
    getActiveBuild(supabase, vehicleId),
  ]);
  if (!vehicle) notFound();

  const isOwner = user?.id === vehicle.owner_id;
  // Where the owner's score counts (their crew), for the row under it.
  const ownerCrew = isOwner ? await getPrimaryCrewForUser(supabase, vehicle.owner_id).catch(() => null) : undefined;

  // A visit from a post counts toward its Creator Studio stats. Recorded
  // by the page once it's on screen (RecordVisit below), not here: the
  // feed preloads this page, and a preload isn't a visit. Skipped for a
  // logged-out viewer and the car's own owner.
  const countVisit = Boolean(sourcePostId && user && !isOwner);

  const battleRecordPromise = loadBattleRecord(supabase, vehicleId).catch(() => null);

  // The mod list: parts, then their catalog rows, photos and (owner only)
  // click counts together.
  const partsPromise = (async () => {
    const buildParts = activeBuild ? await listBuildParts(supabase, activeBuild.id) : [];
    const [linkedParts, partMedia, clickCountsByBuildPart] = await Promise.all([
      getPartsByIds(
        supabase,
        buildParts.map((p) => p.part_id).filter((id): id is string => Boolean(id)),
      ),
      getMediaByIds(
        supabase,
        buildParts.map((p) => p.media_id).filter((id): id is string => Boolean(id)),
      ),
      // Only ever shown to the owner (see ModificationList), so skip the
      // query entirely for everyone else.
      isOwner
        ? getPartClickCountsForBuildParts(supabase, buildParts.map((p) => p.id))
        : Promise.resolve(new Map<string, number>()),
    ]);
    return { buildParts, linkedParts, partMedia, clickCountsByBuildPart };
  })();

  const postThumbnailsPromise = listFeedPosts(supabase, { vehicleIds: [vehicleId], limit: 60 }).then((posts) =>
    composeThumbnails(supabase, posts),
  );

  // Population is every active, rated build on SORZA — deliberately not
  // scoped to verified-only (the leaderboard's own population), since an
  // unverified vehicle can still have a rating and this modal isn't
  // claiming leaderboard rank, just "of rated builds" generally.
  const topPercentPromise =
    activeBuild?.score != null
      ? listAllRatingScores(supabase).then((scores) => computeTopPercent(activeBuild.score!, scores))
      : Promise.resolve(null);

  // Degrade gracefully if the rating-history migration hasn't been
  // applied yet — every rated vehicle's page runs this on every visit,
  // so an unhandled error here would take down the whole page, not just
  // the sparkline in the breakdown modal.
  const ratingHistoryPromise: Promise<Awaited<ReturnType<typeof listBuildRatingHistory>>> = activeBuild
    ? listBuildRatingHistory(supabase, activeBuild.id).catch((err) => {
        console.error("listBuildRatingHistory failed:", err);
        return [];
      })
    : Promise.resolve([]);

  // Unlike topPercent, this is scoped to the exact same population the
  // leaderboard itself ranks against — verified vehicles only — so the
  // rank number shown here is never a claim the real leaderboard
  // wouldn't back up. A not-yet-verified vehicle simply doesn't get one,
  // rather than a rank that would be wrong the moment they checked
  // /leaderboard themselves.
  // A car in a category that ranks on its own board (ATVs) is ranked
  // there, not against the main board it never appears on.
  const ownBoard = !isOnMainBoard(vehicle.category);
  const rankBoard = ownBoard
    ? {
        href: `/leaderboard?category=${vehicle.category}`,
        label: `On the ${VEHICLE_CATEGORY_LABELS[vehicle.category as VehicleCategory] ?? "category"} leaderboard`,
      }
    : null;
  const rankPositionPromise: Promise<RankPosition | null> =
    isOwner && activeBuild?.score != null && vehicle.ownership_verification_status === "approved"
      ? (ownBoard
          ? Promise.all([listLeaderboardVehicleIds(supabase), listVehicleIdsByCategory(supabase, vehicle.category)]).then(
              ([approved, inCategory]) => {
                const approvedSet = new Set(approved);
                return inCategory.filter((id) => approvedSet.has(id));
              },
            )
          : listMainBoardVehicleIds(supabase)
        )
          .then((ids) => listAllRatingScores(supabase, ids))
          .then((scores) => computeRankPosition(activeBuild.score!, scores))
      : Promise.resolve(null);

  // Degrade gracefully if the peer-ratings migration hasn't been
  // applied yet — same "missing table shouldn't take down the page"
  // reasoning as ratingHistory above.
  const peerPromise = Promise.all([
    getPeerRatingSummary(supabase, vehicle.id),
    user && !isOwner ? getMyPeerRating(supabase, vehicle.id, user.id) : Promise.resolve(null),
  ]).catch((err) => {
    console.error("Peer rating fetch failed:", err);
    return [{ average: null, count: 0 }, null] as const;
  });

  // The ratings that came with a "why" (0143), with who gave them. Empty
  // before that migration, or if anything here fails.
  const reasonsPromise = (async (): Promise<{ list: RatingReasonView[]; mine: string | null }> => {
    const [rows, mine] = await Promise.all([
      listPeerRatingReasons(supabase, vehicle.id),
      user && !isOwner ? getMyPeerRatingReason(supabase, vehicle.id, user.id) : Promise.resolve(null),
    ]);
    const profiles = await getProfilesByIds(supabase, [...new Set(rows.map((r) => r.raterId))]);
    const byId = new Map(profiles.filter((p) => !p.is_banned).map((p) => [p.id, p]));
    const avatarIds = [...byId.values()].map((p) => p.avatar_media_id).filter((id): id is string => Boolean(id));
    const avatars = new Map(
      (await getMediaByIds(supabase, avatarIds)).map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
    );
    const list = rows.flatMap((r): RatingReasonView[] => {
      const p = byId.get(r.raterId);
      if (!p) return [];
      return [{
        id: r.id,
        raterId: r.raterId,
        username: p.username,
        avatarUrl: p.avatar_media_id ? (avatars.get(p.avatar_media_id) ?? null) : null,
        stars: r.stars,
        reason: r.reason,
      }];
    });
    return { list, mine };
  })().catch(() => ({ list: [] as RatingReasonView[], mine: null }));

  const [
    owner,
    gallery,
    heroMedia,
    { buildParts, linkedParts, partMedia, clickCountsByBuildPart },
    maintenanceRecords,
    postThumbnails,
    topPercent,
    ratingHistory,
    rankPosition,
    [peerRatingSummary, myPeerRating],
  ] = await Promise.all([
    getProfileByUserId(supabase, vehicle.owner_id),
    listVehicleMedia(supabase, vehicleId),
    vehicle.hero_media_id ? getMediaById(supabase, vehicle.hero_media_id) : Promise.resolve(null),
    partsPromise,
    isOwner ? listMaintenanceForVehicle(supabase, vehicleId) : Promise.resolve([]),
    postThumbnailsPromise,
    topPercentPromise,
    ratingHistoryPromise,
    rankPositionPromise,
    peerPromise,
  ]);
  const ratingReasons = await reasonsPromise;
  const partsById = new Map(linkedParts.map((p) => [p.id, p]));
  const partMediaUrlById = new Map(
    partMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );

  const currentSubscores = (activeBuild?.ai_rating_subscores ?? null) as BuildRatingSubscores | null;

  // The owner's battle-video picker: only worth showing once the car has videos.
  const loadBattleVideoOptions = async (): Promise<BattleVideoOptions | null> => {
    const videos = await listVehicleVideos(supabase, [vehicle.id]).catch(() => []);
    if (videos.length === 0) return null;
    return {
      choice: battleVideoChoice({ battleMediaId: vehicle.battle_media_id ?? null, heroMediaId: vehicle.hero_media_id, videos }),
      heroUrl,
      title,
      username: owner?.username ?? null,
      videos: videos.map((v) => ({ mediaId: v.mediaId, url: publicMediaUrl(supabase, v.storagePath) })),
    };
  };
  const heroUrl = heroMedia
    ? publicMediaUrl(supabase, heroMedia.storage_path)
    : null;

  const title = vehicle.nickname || `${vehicle.make} ${vehicle.model}`;
  const nameColorItem = owner?.equipped_vehicle_name_color
    ? getStoreItem(owner.equipped_vehicle_name_color)
    : undefined;

  const eyebrow = (
    vehicle.nickname ? [vehicle.year, vehicle.make, vehicle.model] : [vehicle.year, vehicle.trim]
  )
    .filter(Boolean)
    .join(" · ");
  const score = activeBuild?.score ?? null;
  // What the owner's next re-rate costs (rerateCost), when the cheaper
  // one opens, and their points. Admins re-rate for free.
  const freeRateAt =
    isOwner && !owner?.is_admin
      ? nextFreeRateAt(activeBuild?.ai_rating_last_attempt_at ?? activeBuild?.ai_rating_rated_at ?? null)
      : null;
  const rerateCostNow = isOwner && !owner?.is_admin ? rerateCost({ rated: score != null, freeAt: freeRateAt }) : 0;
  const pointsBalance = rerateCostNow > 0 && user ? await getPointsBalance(supabase, user.id).catch(() => 0) : 0;
  // Right after their car is rated, an owner who follows almost nobody
  // gets builders like theirs to follow, under the score: following
  // someone on day one goes with twice the return rate (2026-12-16
  // audit). Best-effort; it never blocks the page.
  const ownerSuggestions =
    isOwner && user && score != null && (await getFollowingCount(supabase, user.id).catch(() => FOLLOWING_ENOUGH)) < FOLLOWING_ENOUGH
      ? await listSuggestedFollows(supabase, user.id, {
          seed: { category: vehicle.category, make: vehicle.make },
          limit: 6,
        }).catch(() => [])
      : [];
  // Errors read as already paid, so a failed check never dangles a bonus.
  const tiktokBonusClaimed =
    isOwner && user && score != null ? await hasTikTokShareBonus(supabase, user.id, vehicle.id).catch(() => true) : true;
  // The owner's own rank decal, for an approved and rated car, while
  // decals can be printed (Stripe and Printful both set up).
  const decalTier =
    decalsEnabled(isOwner && (owner?.is_admin ?? false)) &&
    earnedDecalTier({
      ownerId: vehicle.owner_id,
      viewerId: user?.id ?? null,
      verificationStatus: vehicle.ownership_verification_status,
      score,
    });
  const decalOffer =
    decalTier && score != null
      ? { vehicleId: vehicle.id, tier: decalTier, score, carName: title, photoUrl: heroUrl }
      : null;
  // The owner's build poster, for an approved, rated car with a cover
  // photo, while posters can be printed (admins can test before that).
  const posterOffer = postersEnabled(isOwner && (owner?.is_admin ?? false))
    ? buildPosterOffer({ vehicle, build: activeBuild, hero: heroMedia, viewerId: user?.id ?? null, photoUrl: heroUrl })
    : null;

  const hasRatablePhoto = Boolean(heroMedia) || gallery.some((g) => g.media.kind === "image");
  // The rate panel sits under a photo that fills most of a phone screen,
  // so an owner who'd just added a car never saw it: most unrated cars
  // were never even tried. This puts the way in on the photo itself.
  const showRateCta = isOwner && score == null && hasRatablePhoto;

  return (
    <div className="flex-1 pb-16">
      {countVisit && sourcePostId && <RecordVisit kind="vehicle" targetId={vehicleId} sourcePostId={sourcePostId} />}
      <VehicleHero
        title={title}
        eyebrow={eyebrow}
        heroUrl={heroUrl}
        galleryUrls={gallery.filter((g) => g.media.kind === "image").map((g) => publicMediaUrl(supabase, g.media.storage_path))}
        isOwner={isOwner}
        owner={owner ? { username: owner.username, isVerified: Boolean(owner.is_verified) } : null}
        nameColor={nameColorItem ? { value: nameColorItem.value, effectClassName: nameColorItem.effectClassName } : undefined}
        showRateCta={showRateCta}
        topLeft={
          decalOffer && decalParam !== "ordered" ? (
            <DecalHeroButton offer={decalOffer} priceCents={DECAL_PRICE_CENTS} />
          ) : undefined
        }
        topRight={
          <VehicleShareButton
            vehicleId={vehicle.id}
            text={buildShareText({ title, score, isOwner })}
            refUsername={isOwner ? owner?.username : undefined}
          />
        }
      />

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-5 pt-8 sm:px-6 sm:pt-10">
        {isOwner ? (
          <section id="score" className="scroll-mt-24">
            <div id="rate" className="scroll-mt-24">
            <RateBuildPanel
              vehicleId={vehicle.id}
              crew={ownerCrew === undefined ? undefined : ownerCrew ? { id: ownerCrew.crew.id, name: ownerCrew.crew.name } : null}
              kind={vehicleKind(vehicle.category)}
              currentScore={score}
              currentBonus={activeBuild?.score_bonus ?? 0}
              currentStrengths={activeBuild?.ai_rating_strengths ?? null}
              currentLimitingFactors={activeBuild?.ai_rating_limiting_factors ?? null}
              currentSubscores={currentSubscores}
              topPercent={topPercent}
              ratingHistory={ratingHistory}
              rankPosition={rankPosition}
              rankBoard={rankBoard}
              shareText={buildShareText({ title, score, isOwner })}
              cardUrl={
                score != null && heroMedia?.kind === "image"
                  ? `/garage/${vehicle.id}/card?v=${encodeURIComponent(`${activeBuild?.ai_rating_rated_at ?? ""}:${heroMedia.id}`)}`
                  : undefined
              }
              refUsername={owner?.username}
              tiktokBonusClaimed={tiktokBonusClaimed}
              savedPending={activeBuild ? pendingRatingFromBuild(activeBuild) : null}
              hasPhotos={hasRatablePhoto}
              autoStart={
                scoreParam === "1" &&
                score == null &&
                hasRatablePhoto &&
                rerateCostNow === 0 &&
                !(activeBuild && pendingRatingFromBuild(activeBuild))
              }
              rerate={{ freeAt: freeRateAt?.toISOString() ?? null, balance: pointsBalance, cost: rerateCostNow }}
              decal={
                decalsEnabled(owner?.is_admin ?? false) && vehicle.ownership_verification_status === "approved"
                  ? { carName: title, photoUrl: heroUrl, priceCents: DECAL_PRICE_CENTS }
                  : null
              }
            />
            </div>
          </section>
        ) : (
          score != null && (
            <section id="score" className="scroll-mt-24">
              <VisitorScorePanel
                score={score}
                bonus={activeBuild?.score_bonus ?? 0}
                subscores={currentSubscores}
                topPercent={topPercent}
                history={ratingHistory}
                kind={vehicleKind(vehicle.category)}
                strengths={activeBuild?.ai_rating_strengths ?? null}
                limitingFactors={activeBuild?.ai_rating_limiting_factors ?? null}
                summary={activeBuild?.ai_rating_summary ?? null}
                signedIn={Boolean(user)}
              />
            </section>
          )
        )}

        {isOwner && (
          <LeaderboardStatus
            status={vehicle.ownership_verification_status}
            hasPhoto={Boolean(heroMedia) || gallery.some((g) => g.media.kind === "image")}
            rated={score != null}
            rejectionReason={vehicle.ownership_rejection_reason ?? null}
          />
        )}

        {ownerSuggestions.length > 0 && (
          <SuggestedFollowsRow suggestions={ownerSuggestions} title="Builders to follow" className="" />
        )}

        {decalOffer && (
          <DecalCard offer={decalOffer} priceCents={DECAL_PRICE_CENTS} justOrdered={decalParam === "ordered"} />
        )}
        {posterOffer && <PosterCard offer={posterOffer} justOrdered={posterParam === "ordered"} />}

        <BattleCarCard
          vehicleId={vehicle.id}
          record={await battleRecordPromise}
          skip={isOwner && user ? await loadSkipLineState(supabase, vehicle, score, user.id) : null}
          video={isOwner ? await loadBattleVideoOptions() : null}
        />

        <PeerRatingCard
          vehicleId={vehicle.id}
          summary={peerRatingSummary}
          myInitialRating={myPeerRating}
          myInitialReason={ratingReasons.mine}
          reasons={ratingReasons.list}
          viewerId={user?.id ?? null}
          canRate={Boolean(user) && !isOwner}
        />


        {!isOwner && user && buildParts.length > 0 && (
          <CopyBuildButton
            sourceVehicleId={vehicle.id}
            myVehicles={await listVehiclesByOwner(supabase, user.id)}
          />
        )}

        {vehicle.description && (
          <section>
            <SectionTitle>About</SectionTitle>
            <p className="whitespace-pre-wrap px-1 text-[0.9375rem] leading-relaxed text-foreground/90">
              {vehicle.description}
            </p>
          </section>
        )}

        <VehicleSpecs vehicle={vehicle} />

        {isOwner && (
          <section id="manage" className="scroll-mt-20">
            <SectionTitle>Manage</SectionTitle>
            <GroupedList>
              <CoverPhotoUploader
                vehicleId={vehicle.id}
                userId={user!.id}
                hasPhoto={Boolean(vehicle.hero_media_id)}
              />
              <GroupedRow
                href={`/garage/${vehicle.id}/edit`}
                label="Edit details"
                icon={
                  <RowIcon color="#8e8e93">
                    <EditIcon />
                  </RowIcon>
                }
              />
              <GroupedRow
                href="/tools/fitment"
                label="Fitment calculator"
                icon={
                  <RowIcon color="#30b0c7">
                    <WheelIcon />
                  </RowIcon>
                }
              />
              <DeleteVehicleButton vehicleId={vehicle.id} />
            </GroupedList>
          </section>
        )}
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <VehicleTabs
          vehicleId={vehicle.id}
          vehicleLabel={[vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ")}
          userId={user?.id ?? null}
          isOwner={isOwner}
          budgetSummary={calculateBudgetSummary(buildParts, activeBuild?.budget_cents ?? null)}
          buildParts={buildParts}
          partsById={partsById}
          partMediaUrlById={partMediaUrlById}
          clickCountsByBuildPart={clickCountsByBuildPart}
          photos={gallery.map((g) => ({
            vehicleMediaId: g.id,
            url: publicMediaUrl(supabase, g.media.storage_path),
          }))}
          ratedPhotoIds={ratedGalleryIds(
            gallery.map((g) => ({ id: g.id, mediaId: g.media_id, kind: g.media.kind })),
            heroMedia?.id ?? null,
          )}
          hasCover={Boolean(heroMedia)}
          posts={postThumbnails}
          maintenanceRecords={maintenanceRecords}
        />

        {!isOwner && user && (
          <div className="mt-12 flex justify-center">
            <ReportButton targetType="vehicle" targetId={vehicle.id} />
          </div>
        )}
      </div>
    </div>
  );
}
