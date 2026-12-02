"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { getVehicleById } from "@/lib/db/vehicles";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMyPeerRating, upsertPeerRating, deletePeerRating, setPeerRatingReason } from "@/lib/db/peer-ratings";
import { parseRatingReason } from "@/lib/validation/rating-reason";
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

export interface PeerRatingReasonState {
  error: string | null;
  /** What was saved: null when the reason was cleared. */
  reason: string | null;
}

/** Saves the optional "why" on your rating of someone's build (0143),
 * or clears it when blank. You have to have rated the car first. The
 * owner gets a push the first time a rating of theirs comes with one. */
export async function savePeerRatingReasonAction(vehicleId: string, raw: string): Promise<PeerRatingReasonState> {
  const parsed = parseRatingReason(typeof raw === "string" ? raw : "");
  if (parsed.error !== null) return { error: parsed.error, reason: null };
  const { reason } = parsed;

  const { supabase, user } = await requireConfirmedUser();
  const vehicle = await getVehicleById(supabase, vehicleId);
  if (!vehicle) return { error: "Not found.", reason: null };

  let result: Awaited<ReturnType<typeof setPeerRatingReason>>;
  try {
    result = await setPeerRatingReason(supabase, vehicleId, user.id, reason);
  } catch (err) {
    // 42703: the column isn't there yet (before 0143).
    if ((err as { code?: string } | null)?.code === "42703") {
      return { error: "Notes on ratings aren't switched on yet.", reason: null };
    }
    console.error("savePeerRatingReasonAction failed:", err);
    return { error: "Couldn't save that. Try again.", reason: null };
  }
  if (!result) return { error: "Rate it first, then say why.", reason: null };

  if (reason && result.previous === null && vehicle.owner_id !== user.id) {
    after(async () => {
      const rater = await getProfileByUserId(supabase, user.id);
      const said = reason.length > 120 ? `${reason.slice(0, 117)}...` : reason;
      await sendPushToUser(
        vehicle.owner_id,
        {
          title: `@${rater?.username ?? "Someone"} on your ${vehicleDisplayName(vehicle)}`,
          body: `"${said}"`,
          url: `/garage/${vehicleId}`,
        },
        "ratings",
      );
    });
  }

  revalidatePath(`/garage/${vehicleId}`);
  return { error: null, reason };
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
