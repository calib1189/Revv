/**
 * The shirt bag: several tees bought in one checkout. The page keeps the
 * bag (designs, fits, colours, sizes, quantities); prices and variants are
 * always looked up again here, from products.ts, never trusted from it.
 */
import { teeOrderLine, type TeeColor, type TeeDesign, type TeeFit, type TeeSize } from "@/lib/merch/products";

/** Most shirts in one order. Each becomes its own tee_orders row, and
 * their ids ride in the Stripe session's metadata (500 characters a value:
 * 10 ids fit with room to spare). */
export const TEE_BAG_MAX = 10;

export interface BagItem {
  designId: string;
  fit: string;
  color: string;
  size: string;
  quantity: number;
}

const sameShirt = (a: BagItem, b: BagItem) => a.designId === b.designId && a.fit === b.fit && a.color === b.color && a.size === b.size;

export function bagCount(bag: readonly BagItem[]): number {
  return bag.reduce((n, item) => n + item.quantity, 0);
}

/** Adds one shirt: the same shirt again raises its quantity. Past the cap
 * the bag comes back unchanged. */
export function addToBag(bag: readonly BagItem[], item: BagItem): BagItem[] {
  const room = TEE_BAG_MAX - bagCount(bag);
  const add = Math.min(item.quantity, room);
  if (add <= 0) return [...bag];
  const i = bag.findIndex((b) => sameShirt(b, item));
  if (i === -1) return [...bag, { ...item, quantity: add }];
  return bag.map((b, j) => (j === i ? { ...b, quantity: b.quantity + add } : b));
}

/** Sets one line's quantity, within the cap; zero removes it. */
export function setBagQuantity(bag: readonly BagItem[], index: number, quantity: number): BagItem[] {
  const others = bagCount(bag) - (bag[index]?.quantity ?? 0);
  const q = Math.max(0, Math.min(Math.floor(quantity), TEE_BAG_MAX - others));
  return q === 0 ? bag.filter((_, j) => j !== index) : bag.map((b, j) => (j === index ? { ...b, quantity: q } : b));
}

export interface CheckoutLine {
  design: TeeDesign;
  fit: TeeFit;
  color: TeeColor;
  size: TeeSize;
  variantId: number;
  /** Per shirt. */
  priceCents: number;
  quantity: number;
}

/** The bag as priced, orderable lines (duplicates merged), or null if it's
 * empty, over the cap, or holds anything that isn't sold right now. */
export function checkoutLines(bag: readonly BagItem[], now: number = Date.now()): CheckoutLine[] | null {
  if (bag.length === 0) return null;
  const lines: CheckoutLine[] = [];
  for (const item of bag) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) return null;
    const line = teeOrderLine(item.designId, item.size, item.color, now, item.fit);
    if (!line) return null;
    const same = lines.find((l) => l.design.id === line.design.id && l.fit === line.fit && l.color === line.color && l.size === line.size);
    if (same) same.quantity += item.quantity;
    else lines.push({ design: line.design, fit: line.fit, color: line.color, size: line.size, variantId: line.variantId, priceCents: line.priceCents, quantity: item.quantity });
  }
  if (lines.reduce((n, l) => n + l.quantity, 0) > TEE_BAG_MAX) return null;
  return lines;
}

/** What the bag costs, US shipping included; lines no longer sold count 0. */
export function bagSubtotalCents(bag: readonly BagItem[], now: number = Date.now()): number {
  return bag.reduce((sum, item) => sum + (teeOrderLine(item.designId, item.size, item.color, now, item.fit)?.priceCents ?? 0) * item.quantity, 0);
}
