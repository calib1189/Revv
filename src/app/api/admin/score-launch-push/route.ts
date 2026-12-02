import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { listBuildScores } from "@/lib/db/build-scores";
import { listVehiclesByIds } from "@/lib/db/vehicles";
import { sendPushToUser } from "@/lib/push/send";
import { runInBatches } from "@/lib/push/afternoon";
import { claimLogSlot } from "@/lib/daily/notify";
import { vehicleDisplayName } from "@/lib/vehicles/display-name";

export const runtime = "nodejs";

/** One-off, admin-only: tells every owner whose score rose when battle
 * wins and star ratings started counting (0140) about their new score.
 * One push per owner (their car with the biggest bonus). Logged under a
 * fixed key so running it again never sends anyone a second one. */
const LAUNCH_LOG_DAY = "2000-01-01";
const LAUNCH_LOG_SLOT = 0; // the log only takes slots 0-9; the fixed day keeps it unique

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Not found", { status: 404 });
  const profile = await getProfileByUserId(await createClient(), user.id).catch(() => null);
  if (!profile?.is_admin) return new NextResponse("Not found", { status: 404 });

  const service = createServiceRoleClient();
  const boosted = (await listBuildScores(service)).filter((s) => s.bonus > 0);
  const vehicles = await listVehiclesByIds(service, boosted.map((s) => s.vehicleId));
  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));

  const bestByOwner = new Map<string, (typeof boosted)[number]>();
  for (const s of boosted) {
    const owner = vehicleById.get(s.vehicleId)?.owner_id;
    if (!owner) continue;
    const current = bestByOwner.get(owner);
    if (!current || s.bonus > current.bonus) bestByOwner.set(owner, s);
  }

  let sent = 0;
  await runInBatches(
    [...bestByOwner.entries()].map(([ownerId, s]) => async () => {
      const vehicle = vehicleById.get(s.vehicleId);
      if (!vehicle) return;
      if (!(await claimLogSlot(service, ownerId, LAUNCH_LOG_DAY, "announce", LAUNCH_LOG_SLOT))) return;
      await sendPushToUser(
        ownerId,
        {
          title: "Your SORZA score just went up",
          body: `Battle wins and star ratings now count. Your ${vehicleDisplayName(vehicle)} is now ${s.score.toFixed(2)} (+${s.bonus.toFixed(2)}). Keep winning to climb.`,
          url: `/garage/${vehicle.id}`,
        },
        "leaderboard",
      );
      sent += 1;
    }),
  );
  return NextResponse.json({ owners: bestByOwner.size, sent });
}
