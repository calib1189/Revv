"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { voteForDailyEntryAction } from "@/features/daily/actions";
import { ShareEntryButton } from "@/features/daily/share-entry-button";
import { PENDING_VOTE_COOKIE, PENDING_VOTE_MAX_AGE } from "@/lib/daily/pending-vote";
import { CheckIcon } from "@/components/ui/icons";

/** The action under an entry on its vote link: vote (or sign up to vote),
 * then the nudge to enter your own car; for the entrant, their link to
 * share and their running count. */
export function EntryVotePanel({
  entryId,
  username,
  viewer,
  isOpen,
  initialVoted,
  ownVotes,
  prize,
  deadline,
}: {
  entryId: string;
  username: string;
  /** Null when signed out. */
  viewer: { username: string | null; isOwner: boolean } | null;
  isOpen: boolean;
  initialVoted: boolean;
  /** The entrant's own count, shown only to them. */
  ownVotes: number;
  /** "$50 in SORZA Coins", or null on an ordinary day. */
  prize: string | null;
  /** "midnight", or "Monday at midnight" for a challenge running longer. */
  deadline: string;
}) {
  const [voted, setVoted] = useState(initialVoted);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // A vote toggles: a double tap must not cast it and take it back.
  const inFlight = useRef(false);
  const router = useRouter();
  const shareText = prize
    ? `Vote for my car on SORZA. Most votes by ${deadline} wins ${prize}. Takes 5 seconds:`
    : "Vote for my car on SORZA. Takes 5 seconds:";

  if (!isOpen) {
    return (
      <Link
        href="/daily/results"
        className="pressable flex h-12 w-full items-center justify-center rounded-full bg-foreground/[0.1] text-[0.9375rem] font-semibold"
      >
        Voting has closed. See the results
      </Link>
    );
  }

  if (viewer?.isOwner) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-center text-[0.9375rem] text-muted">
          <span className="numeral font-semibold text-foreground">{ownVotes}</span> {ownVotes === 1 ? "vote" : "votes"} so
          far. Every friend who votes through your link counts.
        </p>
        <ShareEntryButton entryId={entryId} refUsername={viewer.username} text={shareText} label="Share my vote link" primary />
      </div>
    );
  }

  function vote() {
    if (!viewer) {
      // Remember the tap, then sign up; it's cast once they're in.
      document.cookie = `${PENDING_VOTE_COOKIE}=${entryId}; max-age=${PENDING_VOTE_MAX_AGE}; path=/; samesite=lax`;
      router.push("/signup");
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    const previous = voted;
    setVoted(!previous);
    setError(null);
    startTransition(async () => {
      try {
        const result = await voteForDailyEntryAction(entryId);
        if (result.error) {
          setVoted(previous);
          setError(result.error);
        }
      } catch {
        // Never a raw server message on screen.
        setVoted(previous);
        setError("Couldn't save your vote. Try again.");
      } finally {
        inFlight.current = false;
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={vote}
        disabled={isPending}
        aria-pressed={voted}
        className={`pressable flex h-14 w-full items-center justify-center gap-2 rounded-full text-[1.0625rem] font-semibold ${
          voted ? "bg-foreground/[0.08] text-foreground" : "bg-accent text-accent-foreground"
        }`}
      >
        {voted && <CheckIcon className="h-4 w-4 text-accent" />}
        {voted ? `You voted for @${username}` : `Vote for @${username}`}
      </button>
      {error && (
        <p className="text-center text-[0.8125rem] text-danger" role="alert">
          {error}
        </p>
      )}
      {!viewer && (
        <p className="text-center text-[0.8125rem] text-muted">
          Free, about 10 seconds with Apple or Google. Already on SORZA?{" "}
          <Link
            href={`/login?next=${encodeURIComponent(`/daily/entry/${entryId}`)}`}
            className="font-semibold text-foreground underline underline-offset-2"
          >
            Log in
          </Link>
        </p>
      )}
      {voted && (
        <div className="mt-2 flex flex-col gap-2.5 rounded-[22px] bg-foreground/[0.05] p-4 text-center">
          <p className="text-[1rem] font-semibold">Think your car would win?</p>
          <p className="-mt-1.5 text-[0.875rem] text-muted">
            {prize ? `Enter it before ${deadline}. The winner takes ${prize}.` : "Enter it in today's Sorza Daily."}
          </p>
          <Link
            href="/daily"
            className="pressable flex h-12 w-full items-center justify-center rounded-full bg-foreground text-[0.9375rem] font-semibold text-background"
          >
            Enter my car
          </Link>
          <ShareEntryButton
            entryId={entryId}
            refUsername={viewer?.username ?? null}
            text={`Help @${username} win on SORZA. Takes 5 seconds:`}
            label={`Help @${username} get votes`}
            className="self-center"
          />
        </div>
      )}
    </div>
  );
}
