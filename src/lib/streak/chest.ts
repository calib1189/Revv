/*
 * What's in a streak garage: one for every day of a streak (the day's
 * first visit to the app, the Daily or a battle vote), opened in the
 * Garage Pulse. Not everyone gets the same thing: each chest is
 * a draw, made once by the server when the day is earned and recorded
 * (streak_chests, 0132), so opening it later only reveals it.
 *
 * Mostly points, sometimes a cosmetic that can't be bought anywhere else
 * (streakOnly in the store catalog), rarely a very rare one. Your first
 * chest is always a Rare cosmetic, so the very first one feels like a
 * find. A cosmetic draw skips anything you already own, and if you own
 * every one at that rarity it pays DUPLICATE_POINTS instead.
 */

export type ChestTier = "common" | "uncommon" | "rare" | "epic" | "legendary";

/** The streak-only cosmetics, by the chest tier they turn up in. */
export const CHEST_ITEMS: Record<"rare" | "epic" | "legendary", readonly string[]> = {
  rare: [
    "name_afterburner",
    "bg_burnout",
    "frame_streak",
    "name_tail_light",
    "name_dash_glow",
    "bg_night_run",
    "frame_ember",
    // third set (Dec 2026): paint and pit lane
    "name_brake_glow",
    "name_nardo",
    "name_racing_green",
    "name_heat_shield",
    "bg_satin_black",
    "bg_brushed_alloy",
    "bg_kevlar",
    "bg_pinstripe",
    "frame_brake_glow",
    "frame_racing_green",
    "frame_nardo",
  ],
  epic: [
    "bg_blue_flame",
    "frame_afterburner",
    "name_burnt_titanium",
    "bg_first_light",
    "frame_burnt_titanium",
    "name_midnight_pearl",
    "bg_midnight_pearl",
    "frame_midnight_pearl",
    "name_liquid_chrome",
    "bg_liquid_chrome",
    "frame_liquid_chrome",
  ],
  legendary: ["name_supernova", "bg_supernova", "frame_supernova", "name_eclipse", "bg_eclipse", "frame_eclipse"],
};

type Entry =
  | { tier: ChestTier; chance: number; points: number }
  | { tier: "rare" | "epic" | "legendary"; chance: number; item: true };

/** Every chest after the first. Chances add up to 1 (chest.test.ts).
 * A garage a day, so the prizes are a day's worth: on average about what
 * the old weekly track paid spread over its seven days
 * (economy.test.ts). Since the third set (Dec 2026, 37 cosmetics) a
 * cosmetic turns up about once every ten days, an Epic about once a
 * month and a Legendary about twice a year. */
export const CHEST_TABLE: readonly Entry[] = [
  { tier: "common", chance: 0.5, points: 5 },
  { tier: "uncommon", chance: 0.26, points: 8 },
  { tier: "rare", chance: 0.14, points: 15 },
  { tier: "rare", chance: 0.07, item: true },
  { tier: "epic", chance: 0.025, item: true },
  { tier: "legendary", chance: 0.005, item: true },
];

/** A cosmetic draw that finds you own them all pays this instead. */
export const DUPLICATE_POINTS = 15;

/** What a chest pays while its table (0132) isn't there yet: no draw,
 * just a common garage's points. */
export const FALLBACK_CHEST_POINTS = 5;

export interface ChestPrize {
  tier: ChestTier;
  points: number;
  itemId: string | null;
}

function pickItem(tier: "rare" | "epic" | "legendary", owned: ReadonlySet<string>, pick: number): string | null {
  const open = CHEST_ITEMS[tier].filter((id) => !owned.has(id));
  if (open.length === 0) return null;
  return open[Math.min(open.length - 1, Math.floor(pick * open.length))];
}

/** One chest's prize. `roll` and `pick` are independent random numbers
 * in [0, 1): `roll` decides the tier, `pick` which cosmetic. */
export function drawChest(
  roll: number,
  pick: number,
  { firstChest, owned }: { firstChest: boolean; owned: ReadonlySet<string> },
): ChestPrize {
  if (firstChest) {
    // A cosmetic, starting at Rare; climbing a tier only if you somehow
    // own every one below.
    for (const tier of ["rare", "epic", "legendary"] as const) {
      const itemId = pickItem(tier, owned, pick);
      if (itemId) return { tier, points: 0, itemId };
    }
    return { tier: "rare", points: DUPLICATE_POINTS, itemId: null };
  }

  let edge = 0;
  for (const entry of CHEST_TABLE) {
    edge += entry.chance;
    if (roll >= edge) continue;
    if ("points" in entry) return { tier: entry.tier, points: entry.points, itemId: null };
    const itemId = pickItem(entry.tier, owned, pick);
    return itemId ? { tier: entry.tier, points: 0, itemId } : { tier: entry.tier, points: DUPLICATE_POINTS, itemId: null };
  }
  // Only reachable through float rounding at roll ≈ 1.
  return { tier: "common", points: (CHEST_TABLE[0] as { points: number }).points, itemId: null };
}

/** Average points in a chest after the first. With `allOwned`, every
 * cosmetic draw pays DUPLICATE_POINTS: the most points a chest can
 * average, which economy.test.ts budgets for. */
export function chestExpectedPoints(allOwned: boolean): number {
  return CHEST_TABLE.reduce(
    (sum, entry) => sum + entry.chance * ("points" in entry ? entry.points : allOwned ? DUPLICATE_POINTS : 0),
    0,
  );
}

/** A random number in [0, 1) from the platform's secure generator. */
export function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}
