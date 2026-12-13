import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMyDailyEntryVotes, getMyDailyVote } from "@/lib/db/daily";
import { isChallengeOpen } from "@/lib/daily/day";
import { loadEntryView } from "@/lib/daily/entry-view";
import { Countdown } from "@/features/daily/countdown";
import { EntryVotePanel } from "@/features/daily/entry-vote-panel";
import { Avatar } from "@/features/feed/avatar";
import { VerifiedBadge } from "@/components/ui/verified-badge";

export async function generateMetadata({ params }: { params: Promise<{ entryId: string }> }): Promise<Metadata> {
  const { entryId } = await params;
  const view = await loadEntryView(await createClient(), entryId);
  if (!view) return {};
  const car = view.entry.vehicleTitle ?? "my car";
  const title = `Vote for @${view.entry.username}'s ${car}`;
  const description = view.prize
    ? `Most votes by ${view.deadline} wins ${view.prize} on SORZA. One tap to vote.`
    : `Today's Sorza Daily: ${view.challenge.title}. One tap to vote.`;
  return {
    title,
    description,
    robots: { index: false },
    openGraph: { title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** An entry's vote link: what an entrant shares to get votes. The car,
 * who entered it, the prize and the clock, and one big Vote button
 * (which signs you up first if you're new). */
export default async function DailyEntryPage({ params }: { params: Promise<{ entryId: string }> }) {
  const { entryId } = await params;
  const supabase = await createClient();
  const [view, user] = await Promise.all([loadEntryView(supabase, entryId), getCurrentUser()]);
  if (!view) notFound();
  const { entry, challenge, prize, deadline } = view;

  const isOwner = user?.id === entry.userId;
  const isOpen = isChallengeOpen(challenge);
  const [profile, myVote, ownVotes] = await Promise.all([
    user ? getProfileByUserId(supabase, user.id).catch(() => null) : null,
    user && !isOwner ? getMyDailyVote(supabase, challenge.id, user.id).catch(() => null) : null,
    isOwner ? getMyDailyEntryVotes(supabase, challenge.id).catch(() => 0) : 0,
  ]);

  const ratio =
    entry.photoWidth && entry.photoHeight ? Math.min(Math.max(entry.photoWidth / entry.photoHeight, 0.7), 1.5) : 0.8;

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-16 pt-5 sm:pt-8">
      <div className="flex items-center justify-between gap-3">
        <Link href="/daily" className="micro-label text-muted">
          Sorza Daily
        </Link>
        <span className="flex h-8 items-center gap-2 rounded-full bg-foreground/[0.07] px-3 text-[0.75rem] font-semibold">
          {isOpen ? (
            <>
              <span className="h-2 w-2 rounded-full bg-accent" />
              <span className="tracking-[0.12em] text-muted">ENDS IN</span>
              <Countdown endsAt={challenge.ends_at} clock fallback="--:--:--" className="numeral" />
            </>
          ) : (
            <span className="tracking-[0.12em] text-muted">CLOSED</span>
          )}
        </span>
      </div>

      {prize && (
        <p className="mt-4 text-balance text-[1.75rem] font-bold leading-[1.05] tracking-[-0.03em]">
          Most votes wins <span className="text-accent">{prize}</span>
        </p>
      )}
      <p className={`${prize ? "mt-1.5" : "mt-4"} text-[0.9375rem] text-muted`}>{challenge.title}</p>

      <div
        className="relative mt-4 max-h-[44svh] w-full overflow-hidden rounded-[24px] bg-foreground/[0.06]"
        style={{ aspectRatio: ratio }}
      >
        {entry.photoUrl && (
          <Image src={entry.photoUrl} alt="" fill priority sizes="(min-width: 640px) 512px, 100vw" className="object-cover" />
        )}
      </div>

      <div className="mt-4 flex items-center gap-3">
        <Link href={`/u/${entry.username}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar username={entry.username} avatarUrl={entry.avatarUrl} className="h-11 w-11 text-sm" />
          <span className="min-w-0">
            <span className="flex items-center gap-1 truncate text-[1rem] font-semibold">
              @{entry.username}
              {entry.isVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
            </span>
            {entry.vehicleTitle && <span className="block truncate text-[0.875rem] text-muted">{entry.vehicleTitle}</span>}
          </span>
        </Link>
        {entry.vehicleId && (
          <Link
            href={`/garage/${entry.vehicleId}`}
            className="flex-shrink-0 rounded-full bg-foreground/[0.08] px-3.5 py-2 text-[0.8125rem] font-semibold"
          >
            View car
          </Link>
        )}
      </div>
      {entry.caption && <p className="mt-3 text-[0.9375rem] leading-relaxed">{entry.caption}</p>}

      <div className="mt-6">
        <EntryVotePanel
          entryId={entry.id}
          username={entry.username}
          viewer={user ? { username: profile?.username ?? null, isOwner } : null}
          isOpen={isOpen}
          initialVoted={myVote?.submission_id === entry.id}
          ownVotes={ownVotes}
          prize={prize}
          deadline={deadline}
        />
      </div>

      <p className="mt-10 text-[0.6875rem] leading-relaxed text-muted/80">
        One vote per person per day. Votes stay hidden until the challenge ends.
        {prize ? " Prizes are paid as SORZA Coins inside SORZA, not cash. " : " "}
        <Link href="/daily/rules" className="underline underline-offset-2">
          Official rules
        </Link>
        . Apple is not a sponsor of, and is not involved in, Sorza Daily.
      </p>
    </div>
  );
}
