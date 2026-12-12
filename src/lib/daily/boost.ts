import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getDailyChallengeByDate } from "@/lib/db/daily";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { hasSeenAnnouncement } from "@/lib/db/announcement-views";
import { DAILY_BOOST_LAST_CALL_MS, dailyBoostAnnouncement } from "@/lib/announcements";
import { dailyDateKey, isChallengeOpen } from "@/lib/daily/day";
import { coinsDollarValue, coinsPrizeLabel, isBoostedDay, winnerPoints } from "@/lib/daily/prize";
import type { ChallengeIcon } from "@/lib/daily/rotation";

export interface DailyBoost {
  dateKey: string;
  title: string;
  points: number;
  /** What the Coins are worth at store prices, when that is shown as the prize ($50). */
  dollars: number | null;
  /** A prize on top of the points, as the admin typed it. */
  prize: string | null;
  sponsorName: string | null;
  endsAt: string;
  icon: ChallengeIcon;
  coverUrl: string | null;
  /** The second showing, in the day's last hours. */
  lastCall: boolean;
  /** Cars entered so far, or null when it can't be read. */
  entries: number | null;
}

/** Today's prize day, for the takeover when the app opens: only while
 * it's open, only to someone who hasn't entered, once during the day and
 * once more in its last hours (DAILY_BOOST_LAST_CALL_MS).
 * Null otherwise, and null when anything can't be read, so a failed
 * lookup never shows it on every launch. */
export async function loadDailyBoost(supabase: SupabaseClient<Database>, userId: string): Promise<DailyBoost | null> {
  try {
    const dateKey = dailyDateKey();
    const challenge = await getDailyChallengeByDate(supabase, dateKey);
    if (!challenge || !isBoostedDay(challenge) || !isChallengeOpen(challenge)) return null;
    const lastCall = Date.parse(challenge.ends_at) - Date.now() <= DAILY_BOOST_LAST_CALL_MS;
    const [seen, entry, count] = await Promise.all([
      hasSeenAnnouncement(supabase, userId, dailyBoostAnnouncement(dateKey, lastCall)),
      supabase.from("daily_submissions").select("id").eq("challenge_id", challenge.id).eq("user_id", userId).maybeSingle(),
      supabase.from("daily_submissions").select("id", { count: "exact", head: true }).eq("challenge_id", challenge.id),
    ]);
    if (seen || entry.error || entry.data) return null;
    const [cover] = challenge.cover_media_id ? await getMediaByIds(supabase, [challenge.cover_media_id]) : [];
    return {
      dateKey,
      title: challenge.title,
      points: winnerPoints(challenge),
      dollars: coinsPrizeLabel(challenge) ? coinsDollarValue(winnerPoints(challenge)) : null,
      prize: challenge.prize ?? null,
      sponsorName: challenge.sponsor_name ?? null,
      endsAt: challenge.ends_at,
      icon: challenge.icon,
      coverUrl: cover ? publicMediaUrl(supabase, cover.storage_path) : null,
      lastCall,
      entries: count.error ? null : (count.count ?? null),
    };
  } catch {
    return null;
  }
}
