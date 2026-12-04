"use server";

import { revalidatePath } from "next/cache";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getVehicleById } from "@/lib/db/vehicles";
import { getActiveBuild } from "@/lib/db/builds";
import { insertTikTokSharePoints } from "@/lib/db/points";
import { TIKTOK_SHARE_POINTS } from "@/lib/points/values";

export interface TikTokShareResult {
  /** Points paid by this call: 0 when this car already had its bonus. */
  awarded: number;
  error: string | null;
}

/** Called once the owner has shared a car's score through the share
 * sheet from "Post to TikTok". Pays the bonus once per car (0141). Only
 * the car's owner, and only for a car that has a score to share. */
export async function claimTikTokSharePointsAction(vehicleId: string): Promise<TikTokShareResult> {
  try {
    const { supabase, user } = await requireConfirmedUser();
    const vehicle = await getVehicleById(supabase, vehicleId);
    if (!vehicle || vehicle.owner_id !== user.id) return { awarded: 0, error: "Not found." };
    const build = await getActiveBuild(supabase, vehicleId);
    if (build?.score == null) return { awarded: 0, error: "Rate this car first." };

    const paid = await insertTikTokSharePoints(createServiceRoleClient(), user.id, vehicleId, TIKTOK_SHARE_POINTS);
    if (paid) revalidatePath(`/garage/${vehicleId}`);
    return { awarded: paid ? TIKTOK_SHARE_POINTS : 0, error: null };
  } catch (err) {
    // 23514: the ledger's source_type check, before 0141 has been applied.
    if ((err as { code?: string } | null)?.code === "23514") {
      return { awarded: 0, error: "SORZA Coins for TikTok posts aren't switched on yet." };
    }
    console.error("claimTikTokSharePointsAction failed:", err);
    return { awarded: 0, error: "Couldn't add your Coins. Try again." };
  }
}
