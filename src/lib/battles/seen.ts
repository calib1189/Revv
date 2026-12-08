/** Remembers, per browser, the last day of battle results someone has
 * seen (on screen in the feed, or watched through on the battle page), so
 * they lead until then and are gone after: once a day, not again. A cookie rather than local storage because the
 * server places the slide before the page is sent. */
export const BATTLE_SEEN_COOKIE = "sorza_battle_seen";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 14;

/** The day's results (its date key) have been watched to the last one. */
export function markBattleResultsSeen(dateKey: string) {
  try {
    document.cookie = `${BATTLE_SEEN_COOKIE}=${encodeURIComponent(dateKey)}; path=/; max-age=${MAX_AGE_SECONDS}; samesite=lax`;
  } catch {
    // Cookies blocked: the results just keep leading, which is harmless.
  }
}

/** Whether a day's results should lead: there are some, and this browser
 * hasn't watched them through yet. */
export function shouldLeadWithResults(results: { dateKey: string }[], seenDateKey: string | undefined): boolean {
  return results.length > 0 && seenDateKey !== results[0].dateKey;
}

/** Battles voted in on this device during this visit. The server already
 * leaves a voted battle out of the next feed it builds; this covers the
 * feed that's still open (the tab pager keeps it alive), so the card
 * steps aside once you've scrolled past it instead of waiting for a
 * reload. */
export const BATTLE_VOTED_EVENT = "sorza:battle-voted";
const voted = new Set<string>();

export function markBattleVoted(battleId: string) {
  voted.add(battleId);
  try {
    window.dispatchEvent(new CustomEvent(BATTLE_VOTED_EVENT, { detail: battleId }));
  } catch {
    // No window (tests): the set alone is enough.
  }
}

export function wasBattleVoted(battleId: string): boolean {
  return voted.has(battleId);
}
