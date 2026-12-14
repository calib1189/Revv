import { describe, expect, it } from "vitest";
import { CHEST_ITEMS, CHEST_TABLE, DUPLICATE_POINTS, chestExpectedPoints, drawChest } from "./chest";
import { getStoreItem } from "@/lib/store/catalog";

const none = new Set<string>();

describe("the chest table", () => {
  it("adds up to certainty", () => {
    expect(CHEST_TABLE.reduce((s, e) => s + e.chance, 0)).toBeCloseTo(1, 10);
  });

  it("only holds cosmetics that exist, can't be bought, and appear once", () => {
    const all = Object.values(CHEST_ITEMS).flat();
    expect(new Set(all).size).toBe(all.length);
    for (const id of all) {
      const item = getStoreItem(id);
      expect(item, id).toBeDefined();
      expect(item!.streakOnly, id).toBe(true);
    }
  });
});

describe("drawChest", () => {
  it("makes most chests points", () => {
    expect(drawChest(0.1, 0, { firstChest: false, owned: none })).toEqual({ tier: "common", points: 5, itemId: null });
    expect(drawChest(0.6, 0, { firstChest: false, owned: none })).toEqual({ tier: "uncommon", points: 8, itemId: null });
    expect(drawChest(0.85, 0, { firstChest: false, owned: none })).toEqual({ tier: "rare", points: 15, itemId: null });
  });

  it("sometimes a cosmetic, rarer the higher it goes", () => {
    expect(drawChest(0.93, 0, { firstChest: false, owned: none })).toMatchObject({ tier: "rare", points: 0 });
    expect(drawChest(0.98, 0, { firstChest: false, owned: none }).tier).toBe("epic");
    expect(drawChest(0.999, 0, { firstChest: false, owned: none })).toEqual({
      tier: "legendary",
      points: 0,
      itemId: "name_supernova",
    });
  });

  it("uses `pick` to choose which cosmetic, so not everyone gets the same one", () => {
    const n = CHEST_ITEMS.rare.length;
    const spread = Array.from({ length: n }, (_, i) => (i + 0.5) / n);
    const picks = new Set(spread.map((p) => drawChest(0.93, p, { firstChest: false, owned: none }).itemId));
    expect(picks.size).toBe(CHEST_ITEMS.rare.length);
  });

  it("never gives a cosmetic you own, and pays points when you own them all", () => {
    const owned = new Set(["name_afterburner", "bg_burnout"]);
    expect(drawChest(0.93, 0, { firstChest: false, owned }).itemId).toBe("frame_streak");
    const everyRare = new Set(CHEST_ITEMS.rare);
    expect(drawChest(0.93, 0.5, { firstChest: false, owned: everyRare })).toEqual({
      tier: "rare",
      points: DUPLICATE_POINTS,
      itemId: null,
    });
  });

  it("always makes the first chest a Rare cosmetic, whatever the roll", () => {
    for (const roll of [0, 0.3, 0.99]) {
      const prize = drawChest(roll, 0.5, { firstChest: true, owned: none });
      expect(prize.tier).toBe("rare");
      expect(CHEST_ITEMS.rare).toContain(prize.itemId);
    }
  });
});

describe("the third chest set", () => {
  it("adds 20 garage-only cosmetics: 11 Rare, 6 Epic, 3 Legendary", () => {
    expect(CHEST_ITEMS.rare).toHaveLength(18);
    expect(CHEST_ITEMS.epic).toHaveLength(11);
    expect(CHEST_ITEMS.legendary).toHaveLength(6);
  });

  it("drops a cosmetic about one garage in ten", () => {
    const items = CHEST_TABLE.filter((e) => "item" in e).reduce((s, e) => s + e.chance, 0);
    expect(items).toBeCloseTo(0.1, 10);
  });
});

describe("chestExpectedPoints", () => {
  it("is more when every cosmetic is already owned", () => {
    expect(chestExpectedPoints(true)).toBeGreaterThan(chestExpectedPoints(false));
  });
});
