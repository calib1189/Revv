"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { getVehicleById } from "@/lib/db/vehicles";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMyPeerRating, upsertPeerRating, deletePeerRating } from "@/lib/db/peer-ratings";
import { sendPushToUser } from "@/lib/push/send";
import { vehicleDisplayName } from "@/lib/vehicles/display-name";
import { scoreGainLine, scoreGainSince } from "@/lib/rating/score-gain";
import { notifyLeaderboardDisplacements } from "@/features/leaderboard/notify-displacements";

export interface PeerRatingState {
  error: string | null;
}

export async function submitPeerRatingAction(
  vehicleId: string,
  stars: number,
): Promise<PeerRatingState> {
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    return { error: "Invalid rating." };
  }

  const { supabase, user } = await requireConfirmedUser();
  const vehicle = await getVehicleById(supabase, vehicleId);
  if (!vehicle) return { error: "Not found." };
  if (vehicle.owner_id === user.id) {
    return { error: "You can't rate your own build." };
  }

  let isFirstRating = false;
  const ratedAt = new Date();
  try {
    isFirstRating = (await getMyPeerRating(supabase, vehicleId, user.id)) === null;
    await upsertPeerRating(supabase, vehicleId, user.id, stars);
  } catch (err) {
    console.error("submitPeerRatingAction failed:", err);
    return { error: "Couldn't save your rating. Try again." };
  }

  // Only the first rating from this person. Changing it from 3 to 4
  // stars isn't news to the owner, and tapping through stars would
  // otherwise send a notification per tap. A good rating raises the
  // car's SORZA score (lib/rating/score-bonus.ts), and the same push
  // says by how much.
  if (isFirstRating) {
    after(async () => {
      const [rater, gain] = await Promise.all([
        getProfileByUserId(supabase, user.id),
        scoreGainSince(supabase, vehicleId, ratedAt).catch(() => null),
      ]);
      const rated = `@${rater?.username ?? "Someone"} gave your ${vehicleDisplayName(vehicle)} ${stars} ${stars === 1 ? "star" : "stars"}`;
      await sendPushToUser(
        vehicle.owner_id,
        {
          title: gain ? "Your SORZA score went up" : "SORZA",
          body: gain ? `${rated}. ${scoreGainLine(gain)}.` : rated,
          url: `/garage/${vehicleId}`,
        },
        "ratings",
      );
      if (gain) {
        await notifyLeaderboardDisplacements(vehicleId, vehicle.owner_id, gain.score - gain.gain, gain.score);
      }
    });
  }

  revalidatePath(`/garage/${vehicleId}`);
  return { error: null };
}

export async function removePeerRatingAction(vehicleId: string): Promise<PeerRatingState> {
  const { supabase, user } = await requireConfirmedUser();

  try {
    await deletePeerRating(supabase, vehicleId, user.id);
  } catch (err) {
    console.error("removePeerRatingAction failed:", err);
    return { error: "Couldn't remove your rating. Try again." };
  }

  revalidatePath(`/garage/${vehicleId}`);
  return { error: null };
}
