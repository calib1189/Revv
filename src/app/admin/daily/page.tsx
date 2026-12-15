import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { FlagIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listDailyChallengesBetween, type DailyChallenge } from "@/lib/db/daily";
import { addDays, dailyDateKey } from "@/lib/daily/day";
import { pickChallenge, RECENT_DAYS } from "@/lib/daily/rotation";
import { AdminDailySchedule, type ScheduleDay } from "@/features/daily/admin-daily-schedule";

// Two months: sponsors book their day weeks ahead.
const DAYS_AHEAD = 60;

/** The next two months of Sorza Daily. Each day shows what will run: the
 * challenge an admin scheduled, or the pool pick if nobody did. */
export default async function AdminDailyPage() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const today = dailyDateKey();
  const last = addDays(today, DAYS_AHEAD - 1);

  let scheduled: DailyChallenge[] = [];
  let available = true;
  try {
    scheduled = await listDailyChallengesBetween(supabase, today, last);
  } catch {
    available = false;
  }
  // Recent history, so a pool pick here matches what the job will make:
  // it skips any title used in the last RECENT_DAYS days.
  let history: DailyChallenge[] = [];
  try {
    history = await listDailyChallengesBetween(supabase, addDays(today, -RECENT_DAYS), addDays(today, -1));
  } catch {
    history = [];
  }
  const titleByDate = new Map<string, string>(history.map((c) => [c.challenge_date, c.title]));
  const covers = await getMediaByIds(
    supabase,
    scheduled.flatMap((c) => [c.cover_media_id, c.sponsor_logo_media_id]).filter((id): id is string => Boolean(id)),
  ).catch(() => []);
  const coverUrlById = new Map(covers.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));
  const byDate = new Map(scheduled.map((c) => [c.challenge_date, c]));

  const days: ScheduleDay[] = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const dateKey = addDays(today, i);
    const row = byDate.get(dateKey);
    const recentTitles: string[] = [];
    for (let back = 1; back <= RECENT_DAYS; back += 1) {
      const title = titleByDate.get(addDays(dateKey, -back));
      if (title) recentTitles.push(title);
    }
    const fallback = pickChallenge(dateKey, recentTitles);
    titleByDate.set(dateKey, row?.title ?? fallback.title);
    return {
      dateKey,
      isToday: i === 0,
      isCustom: Boolean(row?.created_by),
      title: row?.title ?? fallback.title,
      description: row?.description ?? fallback.description,
      icon: row?.icon ?? fallback.icon,
      coverMediaId: row?.cover_media_id ?? null,
      coverUrl: row?.cover_media_id ? (coverUrlById.get(row.cover_media_id) ?? null) : null,
      // Undefined until 0109 is applied, hence the ?? null.
      sponsorName: row?.sponsor_name ?? null,
      sponsorUrl: row?.sponsor_url ?? null,
      sponsorLogoMediaId: row?.sponsor_logo_media_id ?? null,
      sponsorLogoUrl: row?.sponsor_logo_media_id ? (coverUrlById.get(row.sponsor_logo_media_id) ?? null) : null,
      prize: row?.prize ?? null,
      winnerPoints: row?.winner_points ?? null,
    };
  });

  return (
    <PageShell width="2xl">
      <PageHeader
        title="Sorza Daily"
        description="Days nobody schedules run the weekday rotation. Editing today changes it right away and keeps the entries already in. Sponsors and prizes are set per day."
      />
      {available && user ? (
        <AdminDailySchedule days={days} adminId={user.id} />
      ) : (
        <EmptyState card icon={<FlagIcon />} title="Scheduling is off" body="Apply migration 0103 to schedule challenges." />
      )}
    </PageShell>
  );
}
