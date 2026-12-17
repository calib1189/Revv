import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { listBuildScores } from "@/lib/db/build-scores";
import { listVehiclesByOwnerIds } from "@/lib/db/vehicles";
import { sendPushToUser } from "@/lib/push/send";
import { listAfternoonPushRecipients, runInBatches } from "@/lib/push/afternoon";
import { claimLogSlot } from "@/lib/daily/notify";
import { addDays, dailyDateKey } from "@/lib/daily/day";
import { biggestSlipPerOwner, slipPushBody, SLIP_WINDOW_DAYS } from "@/lib/rating/score-slip";
import { vehicleDisplayName } from "@/lib/vehicles/display-name";

const DAY_MS = 24 * 60 * 60 * 1000;

/** The hourly job's "your score dropped" step: for each person with push
 * on, in their afternoon, who hasn't had one in the last week, the car
 * whose battle-and-ratings bonus faded the most over the week (rises are
 * pushed the moment they happen; lib/rating/score-slip.ts). Returns how
 * many were sent. */
export async function sendDueSlipPushes(now: Date = new Date()): Promise<number> {
  const service = createServiceRoleClient();
  const recipients = await listAfternoonPushRecipients(service, now);
  if (recipients.length === 0) return 0;

  const day = dailyDateKey(now);
  const since = new Date(now.getTime() - SLIP_WINDOW_DAYS * DAY_MS);
  const log = await service
    .from("daily_push_log")
    .select("user_id")
    .eq("kind", "slipping")
    .gt("day", addDays(day, -SLIP_WINDOW_DAYS))
    .in("user_id", recipients);
  if (log.error) throw log.error;
  const sentThisWeek = new Set(log.data.map((row) => row.user_id));
  const due = recipients.filter((id) => !sentThisWeek.has(id));
  if (due.length === 0) return 0;

  const vehicles = await listVehiclesByOwnerIds(service, due);
  if (vehicles.length === 0) return 0;
  const vehicleIds = vehicles.map((v) => v.id);
  const [scoresNow, scoresThen] = await Promise.all([
    listBuildScores(service, { vehicleIds }),
    listBuildScores(service, { vehicleIds, at: since }),
  ]);
  const bonusThenByBuild = new Map(scoresThen.map((s) => [s.buildId, s.bonus]));
  const ownerOf = new Map(vehicles.map((v) => [v.id, v.owner_id]));

  const slips = biggestSlipPerOwner(
    scoresNow.flatMap((s) => {
      const ownerId = ownerOf.get(s.vehicleId);
      const bonusThen = bonusThenByBuild.get(s.buildId);
      return ownerId && bonusThen !== undefined
        ? [{ vehicleId: s.vehicleId, ownerId, bonusNow: s.bonus, bonusThen, scoreNow: s.score }]
        : [];
    }),
  );
  if (slips.size === 0) return 0;

  const vehicleById = new Map(vehicles.map((v) => [v.id, v]));
  let sent = 0;
  await runInBatches(
    [...slips.values()].map((slip) => async () => {
      const vehicle = vehicleById.get(slip.vehicleId);
      if (!vehicle) return;
      if (!(await claimLogSlot(service, slip.ownerId, day, "slipping"))) return;
      await sendPushToUser(
        slip.ownerId,
        {
          title: "Your SORZA score dropped",
          body: slipPushBody(vehicleDisplayName(vehicle), slip.slip, slip.scoreNow),
          url: `/garage/${vehicle.id}`,
        },
        "leaderboard",
      );
      sent += 1;
    }),
  );
  return sent;
}
