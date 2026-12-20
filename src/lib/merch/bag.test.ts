import { describe, expect, it } from "vitest";
import { addToBag, bagCount, bagSubtotalCents, checkoutLines, setBagQuantity, TEE_BAG_MAX, type BagItem } from "@/lib/merch/bag";

const NOW = Date.parse("2026-12-19T12:00:00Z");
const classic = (size: string, quantity = 1): BagItem => ({ designId: "big-s", fit: "mens", color: "black", size, quantity });

describe("tee bag", () => {
  it("adds the same shirt as one line with a higher quantity", () => {
    const bag = addToBag(addToBag([], classic("L")), classic("L"));
    expect(bag).toEqual([classic("L", 2)]);
    expect(bagCount(bag)).toBe(2);
  });

  it("keeps a different size or colour as its own line", () => {
    const bag = addToBag(addToBag([], classic("L")), classic("XL"));
    expect(bag).toHaveLength(2);
  });

  it("never holds more than the cap", () => {
    let bag: BagItem[] = [];
    for (let i = 0; i < TEE_BAG_MAX + 3; i++) bag = addToBag(bag, classic("M"));
    expect(bagCount(bag)).toBe(TEE_BAG_MAX);
    expect(bagCount(setBagQuantity(bag, 0, 99))).toBe(TEE_BAG_MAX);
  });

  it("drops a line set to zero", () => {
    expect(setBagQuantity([classic("L", 2)], 0, 0)).toEqual([]);
  });

  it("prices each size from the catalog", () => {
    // 2 x $29.99 + 1 x $32.99 (2XL)
    expect(bagSubtotalCents([classic("L", 2), classic("2XL")], NOW)).toBe(2999 * 2 + 3299);
  });

  it("turns the bag into priced lines, refusing anything not sold", () => {
    const lines = checkoutLines([classic("L", 2), { designId: "cow", fit: "crop", color: "white", size: "S", quantity: 1 }], NOW);
    expect(lines?.map((l) => [l.design.id, l.fit, l.size, l.quantity, l.priceCents])).toEqual([
      ["big-s", "mens", "L", 2, 2999],
      ["cow", "crop", "S", 1, 2999],
    ]);
    // Cow Print has no men's fit
    expect(checkoutLines([{ designId: "cow", fit: "mens", color: "white", size: "S", quantity: 1 }], NOW)).toBeNull();
    // an ended drop
    expect(checkoutLines([{ designId: "sunset", fit: "mens", color: "sky", size: "L", quantity: 1 }], NOW)).toBeNull();
    expect(checkoutLines([], NOW)).toBeNull();
    expect(checkoutLines([classic("L", TEE_BAG_MAX + 1)], NOW)).toBeNull();
    expect(checkoutLines([classic("L", 1.5)], NOW)).toBeNull();
  });

  it("merges duplicate lines sent by a stale page", () => {
    const lines = checkoutLines([classic("L"), classic("L")], NOW);
    expect(lines).toHaveLength(1);
    expect(lines?.[0].quantity).toBe(2);
  });
});
