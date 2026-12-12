import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { listUserIdsWithDevicePushTokens } from "@/lib/db/device-push-tokens";
import { listUserIdsWithPushSubscriptions } from "@/lib/db/push-subscriptions";
import { loadPrefs, toPushPrefs } from "@/lib/daily/notify";
import { isAfternoonPushHour, isQuietHour, localHourIn } from "@/lib/daily/notify-schedule";

/** Everyone with push on whose own clock says it's the afternoon push
 * window (isAfternoonPushHour) and who isn't in quiet hours. The hourly
 * job's afternoon pushes each start from this, then apply their own
 * once-a-day or once-ever rule from daily_push_log. */
export async function listAfternoonPushRecipients(
  service: SupabaseClient<Database>,
  now: Date,
): Promise<string[]> {
  const [deviceUsers, browserUsers] = await Promise.all([
    listUserIdsWithDevicePushTokens(service),
    listUserIdsWithPushSubscriptions(service),
  ]);
  const userIds = [...new Set([...deviceUsers, ...browserUsers])];
  if (userIds.length === 0) return [];
  const prefsByUser = await loadPrefs(service, userIds);
  return userIds.filter((id) => {
    const { prefs, timeZone } = toPushPrefs(prefsByUser.get(id));
    return isAfternoonPushHour(localHourIn(timeZone, now), prefs);
  });
}

/** Of `userIds`, the ones with push on and outside their quiet hours
 * right now, each with their own local hour. */
export async function listAwakePushRecipients(
  service: SupabaseClient<Database>,
  userIds: string[],
  now: Date,
): Promise<{ userId: string; localHour: number }[]> {
  if (userIds.length === 0) return [];
  const wanted = new Set(userIds);
  const [deviceUsers, browserUsers] = await Promise.all([
    listUserIdsWithDevicePushTokens(service),
    listUserIdsWithPushSubscriptions(service),
  ]);
  const withPush = [...new Set([...deviceUsers, ...browserUsers])].filter((id) => wanted.has(id));
  if (withPush.length === 0) return [];
  const prefsByUser = await loadPrefs(service, withPush);
  return withPush.flatMap((userId) => {
    const { prefs, timeZone } = toPushPrefs(prefsByUser.get(userId));
    const localHour = localHourIn(timeZone, now);
    return isQuietHour(localHour, prefs) ? [] : [{ userId, localHour }];
  });
}

/** Runs `tasks` ten at a time, ignoring any one failing. */
export async function runInBatches(tasks: (() => Promise<void>)[], size = 10): Promise<void> {
  for (let i = 0; i < tasks.length; i += size) {
    await Promise.all(tasks.slice(i, i + size).map((run) => run().catch(() => undefined)));
  }
}
