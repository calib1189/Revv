import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getDailyChallengeById, getDailySubmissionById, type DailyChallenge } from "@/lib/db/daily";
import { composeDailyEntries, type DailyEntry } from "@/lib/daily/compose";
import { isEntryId } from "@/lib/daily/pending-vote";
import { isBoostedDay, winnerTakes } from "@/lib/daily/prize";
import { closingWords } from "@/lib/daily/day";

export interface EntryView {
  entry: DailyEntry;
  challenge: DailyChallenge;
  /** What the winner takes, on a day with a prize worth shouting about. */
  prize: string | null;
  /** "midnight", or "Monday at midnight" for a challenge running longer. */
  deadline: string;
}

/** One Daily entry with its challenge, for its vote link and the link's
 * card. Null for a bad id or an entry that's gone (or whose challenge
 * hasn't started, which RLS hides). */
export async function loadEntryView(supabase: SupabaseClient<Database>, entryId: string): Promise<EntryView | null> {
  if (!isEntryId(entryId)) return null;
  const submission = await getDailySubmissionById(supabase, entryId).catch(() => null);
  if (!submission) return null;
  const [challenge, entries] = await Promise.all([
    getDailyChallengeById(supabase, submission.challenge_id).catch(() => null),
    composeDailyEntries(supabase, [submission]).catch(() => []),
  ]);
  const entry = entries[0];
  if (!challenge || !entry) return null;
  return {
    entry,
    challenge,
    prize: isBoostedDay(challenge) || challenge.prize ? winnerTakes(challenge) : null,
    deadline: closingWords(challenge.ends_at).by,
  };
}
