import { DAILY_POINTS } from "@/lib/points/values";
import { POINT_PACKS } from "@/lib/points/packs";
import { closingWords } from "@/lib/daily/day";

/** The most an admin can put on one day's winner (0128's check). */
export const MAX_WINNER_POINTS = 10_000;

type WithWinnerPoints = { winner_points?: number | null; prize?: string | null };

/** What first place pays: the day's own amount if an admin set one,
 * otherwise the usual. */
export function winnerPoints(challenge: WithWinnerPoints): number {
  return challenge.winner_points ?? DAILY_POINTS.place[1];
}

/** What one entry at this place is paid. Winners tied for first split
 * the first-place prize evenly (rounded down, at least 1 Coin), so a tie
 * never pays out more than the day promised. Other places pay their
 * usual small amount to everyone there. */
export function placementPoints(place: number, tiedAtPlace: number, firstPlacePoints: number): number {
  if (place === 1) return Math.max(1, Math.floor(firstPlacePoints / Math.max(1, tiedAtPlace)));
  return DAILY_POINTS.place[place] ?? 0;
}

/** A day whose winner gets more than usual: worth shouting about. */
export function isBoostedDay(challenge: WithWinnerPoints): boolean {
  return winnerPoints(challenge) > DAILY_POINTS.place[1];
}

/** What a number of Coins costs in the store, at the smallest pack's
 * price (100 Coins for $0.99), to the nearest whole dollar. */
export function coinsDollarValue(points: number): number {
  const pack = POINT_PACKS[0];
  return Math.round((points * pack.priceCents) / pack.points / 100);
}

/** Below this, a Coins prize is shown as Coins, not dollars. */
const DOLLAR_LABEL_MIN = 10;

/** "$50 in SORZA Coins" for a day whose Coins are worth real money at
 * store prices (and no other prize), so the prize reads as what it's
 * worth. Null otherwise. Always says Coins: it's never cash. */
export function coinsPrizeLabel(challenge: WithWinnerPoints): string | null {
  if (challenge.prize) return null;
  const dollars = coinsDollarValue(winnerPoints(challenge));
  return dollars >= DOLLAR_LABEL_MIN ? `$${dollars} in SORZA Coins` : null;
}

/** Short form for tight spots (a stat, a push title): "$50", or the Coins. */
export function prizeShort(challenge: WithWinnerPoints): string {
  return coinsPrizeLabel(challenge)
    ? `$${coinsDollarValue(winnerPoints(challenge))}`
    : `${winnerPoints(challenge).toLocaleString("en-US")} Coins`;
}

/** "250 Coins", "$50 in SORZA Coins", or "a $50 gift card plus 250 Coins" with a prize. */
export function winnerTakes(challenge: WithWinnerPoints): string {
  const label = coinsPrizeLabel(challenge);
  if (label) return label;
  const points = `${winnerPoints(challenge).toLocaleString("en-US")} Coins`;
  return challenge.prize ? `${challenge.prize} plus ${points}` : points;
}

/** The admin form's field: blank is the usual amount (null). */
export function parseWinnerPoints(input: string): { value: number | null } | { error: string } {
  const text = input.trim().replace(/,/g, "");
  if (text === "") return { value: null };
  if (!/^\d+$/.test(text)) return { error: "Winner's Coins must be a whole number." };
  const n = Number(text);
  if (n < 1 || n > MAX_WINNER_POINTS) return { error: `Winner's Coins must be between 1 and ${MAX_WINNER_POINTS.toLocaleString("en-US")}.` };
  // The usual amount is stored as blank, so a later change to it applies.
  return { value: n === DAILY_POINTS.place[1] ? null : n };
}

/** The Daily's pushes on a boosted day, leading with the points: the
 * morning "it's live" (also sent to yesterday's players once results are
 * in) and the evening last call. Null on an ordinary day, which keeps its
 * usual copy. */
export function boostedPushCopy(
  moment: "live" | "results" | "reminder",
  challenge: WithWinnerPoints & { title: string; sponsor_name?: string | null; ends_at?: string },
  /** How many cars are in so far. A small field is a reason to enter, so
   * the evening reminder says so (only while it's under ten). */
  entries: number | null = null,
  now: Date = new Date(),
): { title: string; body: string } | null {
  if (!isBoostedDay(challenge)) return null;
  const closes = challenge.ends_at ? closingWords(challenge.ends_at, now) : { at: "at midnight", night: "tonight" };
  const points = prizeShort(challenge);
  const by = challenge.sponsor_name ? `, presented by ${challenge.sponsor_name}` : "";
  const takes = winnerTakes(challenge);
  switch (moment) {
    case "live":
      return {
        title: `${points} up for grabs today`,
        body: `Today's Sorza Daily is ${challenge.title}${by}. Enter your ride now, get the votes, and take ${takes}.`,
      };
    case "results":
      return {
        title: `${points} up for grabs today`,
        body: `Yesterday's winner is crowned. Today it's ${challenge.title}${by}, and the winner takes ${takes}. Enter now.`,
      };
    case "reminder":
      if (entries !== null && entries < 10) {
        return {
          title: entries === 0 ? `Nobody has entered for ${points} yet` : `Only ${entries} ${entries === 1 ? "car has" : "cars have"} entered for ${points}`,
          body: `${challenge.title} closes ${closes.at} and the winner takes ${takes}. Your odds are good. Enter your ride now.`,
        };
      }
      return {
        title: `Last call for ${points}`,
        body: `${challenge.title} closes ${closes.night} and the winner takes ${takes}. Enter your ride before the clock runs out.`,
      };
  }
}
