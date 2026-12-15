import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ChevronRightIcon, FlagIcon } from "@/components/ui/icons";
import { listDailyPlacements, listDailySubmissionsForChallenges, listPastDailyChallenges } from "@/lib/db/daily";
import { composeDailyEntries } from "@/lib/daily/compose";
import { dailyDateKey, isChallengeOpen } from "@/lib/daily/day";
import { formatDayShort } from "@/lib/daily/format";
import { settleDueDailyChallenges } from "@/lib/daily/settle";

export const metadata: Metadata = { title: "Past results · Sorza Daily" };

/** Every finished challenge, newest first, with its winner. */
export default async function DailyResultsPage() {
  await settleDueDailyChallenges().catch(() => undefined);
  const supabase = await createClient();
  // Started before today and finished: a challenge stretched over
  // several days is still running, and has no result to show yet.
  const challenges = (await listPastDailyChallenges(supabase, dailyDateKey(), 60).catch(() => [])).filter(
    (c) => !isChallengeOpen(c),
  );
  const placements = await listDailyPlacements(supabase, challenges.map((c) => c.id)).catch(() => []);
  const winners = placements.filter((p) => p.place === 1);

  const winnerSubmissionIds = new Set(winners.map((w) => w.submission_id));
  const submissions = await listDailySubmissionsForChallenges(
    supabase,
    challenges.map((c) => c.id),
  ).catch(() => []);
  const entryCountByChallenge = new Map<string, number>();
  for (const s of submissions) entryCountByChallenge.set(s.challenge_id, (entryCountByChallenge.get(s.challenge_id) ?? 0) + 1);
  const winnerEntries = await composeDailyEntries(
    supabase,
    submissions.filter((s) => winnerSubmissionIds.has(s.id)),
  );
  const entryById = new Map(winnerEntries.map((e) => [e.id, e]));

  return (
    <PageShell width="2xl">
      <PageHeader title="Past results" back={{ href: "/daily", label: "Daily" }} />
      {challenges.length === 0 ? (
        <EmptyState card icon={<FlagIcon />} title="No finished challenges yet" body="Results show up here once the first day ends." />
      ) : (
        <ul className="-mx-2 [&>*+*]:before:absolute [&>*+*]:before:left-[5.75rem] [&>*+*]:before:right-2 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-border [&>*+*]:before:content-['']">
          {challenges.map((c) => {
            const challengeWinners = winners
              .filter((w) => w.challenge_id === c.id)
              .map((w) => entryById.get(w.submission_id))
              .filter((e) => e !== undefined);
            const lead = challengeWinners[0];
            const entries = entryCountByChallenge.get(c.id) ?? 0;
            return (
              <li key={c.id} className="relative">
                <Link
                  href={`/daily/results/${c.challenge_date}`}
                  className="flex min-h-[4.75rem] items-center gap-3 rounded-[16px] px-2 py-2.5 transition-[background-color,transform] duration-150 active:scale-[0.99] active:bg-foreground/[0.05]"
                >
                  {/* Landscape, like the winning photos themselves. */}
                  <span className="relative flex h-[3.25rem] w-[4.5rem] flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-fill text-muted/70">
                    {lead?.photoUrl ? (
                      <Image src={lead.photoUrl} alt="" fill sizes="144px" className="object-cover" />
                    ) : (
                      <FlagIcon className="h-4 w-4" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="micro-label block text-muted">{formatDayShort(c.challenge_date)}</span>
                    <span className="mt-0.5 block truncate text-[0.9375rem] font-semibold tracking-[-0.01em]">{c.title}</span>
                    <span className={`block truncate text-[0.8125rem] ${lead ? "text-foreground/75" : "text-muted"}`}>
                      {lead
                        ? `${challengeWinners.length > 1 ? "Co-winners" : "Winner"} @${challengeWinners.map((w) => w.username).join(", @")}`
                        : entries === 0
                          ? "No entries"
                          : "No votes, no winner"}
                    </span>
                  </span>
                  <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/70" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </PageShell>
  );
}
