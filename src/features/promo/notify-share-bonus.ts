import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listUserIdsWithDevicePushTokens } from "@/lib/db/device-push-tokens";
import { listUserIdsWithPushSubscriptions } from "@/lib/db/push-subscriptions";
import { sendPushToUser } from "@/lib/push/send";
import { runInBatches } from "@/lib/push/afternoon";
import { claimLogSlot, loadPrefs, toPushPrefs } from "@/lib/daily/notify";
import { isQuietHour, localHourIn } from "@/lib/daily/notify-schedule";
import { isPromoPushHour } from "@/lib/promo/post-bonus";
import { isShareBonusPushDue, SHARE_BONUS, shareBonusPushPayload } from "@/lib/promo/share-bonus";

/** The hourly job's Share SORZA step: while the offer runs, everyone with
 * push on hears about it once, in their waking hours and outside quiet
 * hours, under the Updates setting. Claimed in daily_push_log first, so
 * overlapping runs can't send it twice. Waits for 0146: a push to a page
 * that can't take proof yet would waste the one send. */
export async function sendDueShareBonusPushes(now: Date = new Date()): Promise<number> {
  if (!isShareBonusPushDue(now)) return 0;
  const service = createServiceRoleClient();
  const { error: tableMissing } = await service.from("share_proofs").select("id").limit(1);
  if (tableMissing) return 0;

  const [deviceUsers, browserUsers] = await Promise.all([
    listUserIdsWithDevicePushTokens(service),
    listUserIdsWithPushSubscriptions(service),
  ]);
  const userIds = [...new Set([...deviceUsers, ...browserUsers])];
  if (userIds.length === 0) return 0;

  const prefsByUser = await loadPrefs(service, userIds);
  const due = userIds.filter((id) => {
    const { prefs, timeZone } = toPushPrefs(prefsByUser.get(id));
    const hour = localHourIn(timeZone, now);
    return isPromoPushHour(hour) && !isQuietHour(hour, prefs);
  });
  if (due.length === 0) return 0;
  const people = (await getProfilesByIds(service, due)).filter((p) => !p.is_banned);

  const payload = shareBonusPushPayload();
  let sent = 0;
  await runInBatches(
    people.map((person) => async () => {
      if (!(await claimLogSlot(service, person.id, SHARE_BONUS.pushLogDay, "drop", SHARE_BONUS.pushLogSlot))) return;
      await sendPushToUser(person.id, payload, "updates");
      sent += 1;
    }),
  );
  return sent;
}
