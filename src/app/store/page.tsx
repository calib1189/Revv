import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getPointsBalance, listOwnedItemIds } from "@/lib/db/points";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { listActiveBuildsByVehicleIds } from "@/lib/db/builds";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { DECAL_PRICE_CENTS, earnedDecalTier } from "@/lib/decals/eligibility";
import { decalsEnabled } from "@/lib/decals/printful";
import type { DecalOffer } from "@/features/decals/decal-sheet";
import { buildPosterOffer, type PosterOffer } from "@/lib/posters/offer";
import { postersEnabled } from "@/lib/posters/products";
import { merchEnabled } from "@/lib/merch/products";
import { rankForScore } from "@/lib/rating/rank";
import { listCrewsOwnedBy } from "@/lib/db/crews";
import { Suspense } from "react";
import { ShopHome, type OwnedCrewOption } from "@/features/shop/shop-home";
import { listMyShopOrders, type ShopOrder } from "@/lib/db/shop-orders";
import { pointsPacksEnabled } from "@/lib/points/packs";
import { storeWeek } from "@/lib/store/featured";
import { loadShareBonusReminder } from "@/features/promo/load-share-bonus";
import { ShareBonusCard } from "@/features/promo/share-bonus-card";

export default async function StorePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/store");

  const supabase = await createClient();

  // Best-effort: a not-yet-migrated points_ledger/store_items_owned
  // shouldn't crash the page — it just opens with a 0 balance and
  // nothing owned, which is the honest state before that migration
  // has run anyway.
  let balance = 0;
  let ownedItemIds: string[] = [];
  try {
    const [balanceResult, ownedResult] = await Promise.all([
      getPointsBalance(supabase, user.id),
      listOwnedItemIds(supabase, user.id),
    ]);
    balance = balanceResult;
    ownedItemIds = [...ownedResult];
  } catch (err) {
    console.error("Store data fetch failed:", err);
  }

  const [profile, vehicles, ownedCrews, orders] = await Promise.all([
    getProfileByUserId(supabase, user.id),
    listVehiclesByOwner(supabase, user.id),
    listCrewsOwnedBy(supabase, user.id),
    listMyShopOrders(supabase, user.id).catch(() => [] as ShopOrder[]),
  ]);

  const firstVehicle = vehicles[0];
  const garagePreviewLabel = firstVehicle
    ? firstVehicle.nickname || `${firstVehicle.make} ${firstVehicle.model}`
    : "My Car";

  // Prints for every car of theirs that can order one (approved, rated;
  // posters also need a cover photo), while each is switched on.
  const showDecals = decalsEnabled(profile?.is_admin ?? false);
  const showPosters = postersEnabled(profile?.is_admin ?? false);
  let decals: DecalOffer[] = [];
  let posters: PosterOffer[] = [];
  if ((showDecals || showPosters) && vehicles.length > 0) {
    try {
      const builds = await listActiveBuildsByVehicleIds(supabase, vehicles.map((v) => v.id));
      const scoreOf = (vehicleId: string) => builds.get(vehicleId)?.score ?? null;
      const eligible = vehicles.filter(
        (v) =>
          earnedDecalTier({
            ownerId: v.owner_id,
            viewerId: user.id,
            verificationStatus: v.ownership_verification_status,
            score: scoreOf(v.id),
          }) !== null,
      );
      const media = await getMediaByIds(
        supabase,
        eligible.map((v) => v.hero_media_id).filter((id): id is string => Boolean(id)),
      );
      const mediaById = new Map(media.map((m) => [m.id, m]));
      const byScore = (a: { score: number }, b: { score: number }) => b.score - a.score;
      const heroOf = (v: (typeof eligible)[number]) => (v.hero_media_id ? (mediaById.get(v.hero_media_id) ?? null) : null);
      const urlOf = (v: (typeof eligible)[number]) => {
        const hero = heroOf(v);
        return hero ? publicMediaUrl(supabase, hero.storage_path) : null;
      };

      if (showDecals) {
        decals = eligible
          .map((vehicle) => {
            const score = scoreOf(vehicle.id)!;
            return {
              vehicleId: vehicle.id,
              tier: rankForScore(score),
              score,
              carName: vehicle.nickname || `${vehicle.make} ${vehicle.model}`,
              photoUrl: urlOf(vehicle),
            };
          })
          .sort(byScore);
      }
      if (showPosters) {
        posters = eligible
          .map((vehicle) =>
            buildPosterOffer({ vehicle, build: builds.get(vehicle.id) ?? null, hero: heroOf(vehicle), viewerId: user.id, photoUrl: urlOf(vehicle) }),
          )
          .filter((o): o is PosterOffer => o !== null)
          .sort(byScore);
      }
    } catch (err) {
      console.error("Store prints lookup failed:", err);
    }
  }

  // The viewer's own pictures for the cosmetic previews (look-preview):
  // their avatar, their first car's photo, and each crew's logo and photo.
  // Best-effort: without them the previews fall back to initials.
  const previewIds = [
    profile?.avatar_media_id,
    firstVehicle?.hero_media_id,
    ...ownedCrews.flatMap((c) => [c.logo_media_id, c.banner_media_id]),
  ].filter((id): id is string => Boolean(id));
  const previewUrlById = new Map<string, string>();
  try {
    for (const m of await getMediaByIds(supabase, previewIds)) previewUrlById.set(m.id, publicMediaUrl(supabase, m.storage_path));
  } catch (err) {
    console.error("Store preview media lookup failed:", err);
  }
  const previewUrl = (id: string | null | undefined) => (id ? (previewUrlById.get(id) ?? null) : null);

  const crews: OwnedCrewOption[] = ownedCrews.map((crew) => ({
    id: crew.id,
    name: crew.name,
    logoUrl: previewUrl(crew.logo_media_id),
    photoUrl: previewUrl(crew.banner_media_id),
    equipped: {
      crew_name_color: crew.equipped_crew_name_color,
      crew_banner: crew.equipped_crew_banner,
      crew_frame: crew.equipped_crew_frame,
    },
  }));

  const shareBonus = await loadShareBonusReminder(supabase, user.id);

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 sm:px-6">
      {/* Suspense: the wallet reads ?points=added. ShopHome picks up a
          new balance itself when the page refreshes, without remounting
          (which would close the open sheet and reset the tab). */}
      <Suspense fallback={null}>
        <ShopHome
          userId={user.id}
          packsEnabled={pointsPacksEnabled(profile?.is_admin ?? false)}
          week={storeWeek()}
          initialBalance={balance}
          initialOwnedItemIds={ownedItemIds}
          profilePreviewLabel={`@${profile?.username ?? user.id}`}
          profileEquipped={{
            name_color: profile?.equipped_name_color ?? null,
            profile_background: profile?.equipped_profile_background ?? null,
            showcase_frame: profile?.equipped_showcase_frame ?? null,
          }}
          garagePreviewLabel={garagePreviewLabel}
          garageEquipped={{
            vehicle_name_color: profile?.equipped_vehicle_name_color ?? null,
          }}
          previewMedia={{
            avatarUrl: previewUrl(profile?.avatar_media_id),
            carPhotoUrl: previewUrl(firstVehicle?.hero_media_id),
            showcaseAchievementId: profile?.showcased_achievement_ids?.[0] ?? null,
          }}
          crews={crews}
          decals={showDecals ? decals : []}
          posters={showPosters ? posters : []}
          decalPriceCents={DECAL_PRICE_CENTS}
          showTees={merchEnabled(profile?.is_admin ?? false)}
          orders={orders}
          banner={shareBonus ? <ShareBonusCard reminder={shareBonus} /> : undefined}
          isFounder={profile?.is_founder ?? false}
        />
      </Suspense>
    </div>
  );
}
