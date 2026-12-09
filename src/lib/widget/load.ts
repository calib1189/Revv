import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getVehicleById, listMainBoardVehicleIds, listVehiclesByOwner } from "@/lib/db/vehicles";
import { getActiveBuild, listActiveBuildsByVehicleIds, listAllRatingScores } from "@/lib/db/builds";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMediaById, publicMediaUrl } from "@/lib/db/media";
import { loadRankMovement } from "@/lib/leaderboard/load-movement";
import { computeRankPosition } from "@/lib/rating/rank-position";
import { isOnMainBoard, vehicleKind } from "@/lib/vehicles/category";
import { parseSubscores } from "@/lib/rating/parse-subscores";
import { SITE_URL } from "@/lib/site-url";
import { buildWidgetCar, orderWidgetVehicles, type WidgetCar } from "@/lib/widget/car";

/** One car's widget, from public data only (the widget asks with no
 * sign-in). Null when the car doesn't exist or isn't visible. The rank
 * follows the garage page's rule: approved cars on the main board only,
 * so the widget never claims a place the leaderboard wouldn't show. */
export async function loadWidgetCar(supabase: SupabaseClient<Database>, vehicleId: string): Promise<WidgetCar | null> {
  const vehicle = await getVehicleById(supabase, vehicleId);
  if (!vehicle) return null;

  const [build, owner, hero] = await Promise.all([
    getActiveBuild(supabase, vehicle.id),
    getProfileByUserId(supabase, vehicle.owner_id),
    vehicle.hero_media_id ? getMediaById(supabase, vehicle.hero_media_id) : Promise.resolve(null),
  ]);
  if (!owner || owner.is_banned) return null;

  const score = build?.score ?? null;
  const ranked = score != null && vehicle.ownership_verification_status === "approved" && isOnMainBoard(vehicle.category);
  let rank: number | null = null;
  let movement;
  if (ranked) {
    const boardIds = await listMainBoardVehicleIds(supabase);
    const [scores, moves] = await Promise.all([
      listAllRatingScores(supabase, boardIds),
      loadRankMovement(supabase, boardIds).catch(() => new Map()),
    ]);
    rank = computeRankPosition(score, scores).rank;
    movement = build ? moves.get(build.id) : undefined;
  }

  return buildWidgetCar(
    {
      vehicleId: vehicle.id,
      nickname: vehicle.nickname,
      year: vehicle.year,
      make: vehicle.make ?? "",
      model: vehicle.model ?? "",
      username: owner.username,
      photoUrl: hero && hero.kind === "image" ? publicMediaUrl(supabase, hero.storage_path) : null,
      score,
      rank,
      movement,
      subscores: parseSubscores(build?.ai_rating_subscores),
      kind: vehicleKind(vehicle.category),
    },
    SITE_URL,
  );
}

/** The car someone's widget shows: their highest-rated one, else the
 * first they added. Null with no cars. */
/** Most cars the widget will flip through. */
export const WIDGET_MAX_CARS = 10;

/** The person's cars in the order the widget flips through them: rated
 * cars best score first, then unrated ones oldest first. */
export async function listWidgetVehicleIds(supabase: SupabaseClient<Database>, userId: string): Promise<string[]> {
  const vehicles = await listVehiclesByOwner(supabase, userId);
  if (vehicles.length === 0) return [];
  const builds = await listActiveBuildsByVehicleIds(
    supabase,
    vehicles.map((v) => v.id),
  );
  return orderWidgetVehicles(vehicles.map((v) => ({ id: v.id, score: builds.get(v.id)?.score ?? null }))).slice(0, WIDGET_MAX_CARS);
}
