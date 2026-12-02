"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { dailyDateKey } from "@/lib/daily/day";
import { rewardDailyActivity } from "@/lib/daily/rewards";
import { listStreakDays, streakFrom } from "@/lib/daily/streak-days";
import { loadReadyChest, type ReadyChest } from "@/lib/streak/ready-chest";

export interface CheckIn {
  streak: { current: number; activeToday: boolean };
  /** Today's garage (or an older one still closed), ready to open. */
  chest: ReadyChest | null;
}

/** The day's first open of the app, from the Garage Pulse: counts the day
 * for the streak (0142) and draws the day's garage, then says where the
 * streak stands and what's waiting. Safe to call any number of times:
 * the day is recorded once and its garage drawn once. Null signed out. */
export async function checkInAction(): Promise<CheckIn | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const today = dailyDateKey();
  // Best-effort and never throws: before 0142 the open isn't recorded and
  // the streak stands on the Daily and the battle alone.
  await rewardDailyActivity(user.id, today, "opened");
  const supabase = await createClient();
  const [days, chest] = await Promise.all([
    listStreakDays(supabase, user.id).catch(() => null),
    loadReadyChest(supabase, user.id),
  ]);
  const streak = days ? streakFrom(days, today) : null;
  return {
    streak: { current: streak?.current ?? 0, activeToday: streak?.activeToday ?? false },
    chest,
  };
}
