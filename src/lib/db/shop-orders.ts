import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { RANK_LABELS, type RankTier } from "@/lib/rating/rank";
import { posterProductById } from "@/lib/posters/products";
import { teeById, type TeeDesignId } from "@/lib/merch/products";
import { teeBagSale } from "@/lib/sales/sale";

/** One printed order, for the shop's Orders list. */
export interface ShopOrder {
  id: string;
  kind: "decal" | "poster" | "tee";
  title: string;
  detail: string;
  status: "processing" | "printing" | "problem";
  amountCents: number;
  createdAt: string;
  /** Pieces in the order (a bag of shirts ships as one order). */
  count: number;
  /** The printer's order id, to track it; null until it's sent. */
  printerOrderId: string | null;
}

/** Which printer an order id belongs to: Printify's are 24 hex
 * characters, Printful's are numbers. */
export function printerFor(printerOrderId: string | null): "printify" | "printful" | null {
  if (!printerOrderId) return null;
  if (/^[a-f0-9]{24}$/i.test(printerOrderId)) return "printify";
  if (/^\d+$/.test(printerOrderId)) return "printful";
  return null;
}

interface TeeRow {
  id: string;
  design: string;
  size: string;
  variant_id: number;
  status: string;
  amount_cents: number;
  created_at: string;
  printer_order_id: string | null;
}

/** A bag's shirts are separate rows that went to the printer as one
 * order (same printer_order_id): they show, and ship, as one. */
export function groupTeeOrders(rows: TeeRow[]): ShopOrder[] {
  const groups = new Map<string, TeeRow[]>();
  for (const row of rows) {
    if (!STATUS[row.status]) continue;
    const key = row.printer_order_id ?? row.id;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()].map((group) => {
    const first = group[0];
    const statuses = group.map((r) => STATUS[r.status]);
    const sale = teeBagSale(group);
    return {
      id: first.id,
      kind: "tee" as const,
      title: group.length === 1 ? `${teeById(first.design)?.name ?? "SORZA"} tee` : sale.title,
      detail: sale.detail,
      status: statuses.includes("problem") ? "problem" : statuses.includes("processing") ? "processing" : "printing",
      amountCents: group.reduce((sum, r) => sum + r.amount_cents, 0),
      createdAt: group.reduce((min, r) => (r.created_at < min ? r.created_at : min), first.created_at),
      count: group.length,
      printerOrderId: first.printer_order_id,
    };
  });
}

const STATUS: Record<string, ShopOrder["status"] | null> = {
  paid: "processing",
  sent_to_printer: "printing",
  failed: "problem",
  // Never paid, or abandoned at checkout: not an order.
  awaiting_payment: null,
  canceled: null,
};

/** Your paid decal, poster and tee orders, newest first. Each table is
 * read on its own and best-effort, so one that hasn't been migrated
 * yet doesn't hide the others. */
export async function listMyShopOrders(supabase: SupabaseClient<Database>, userId: string): Promise<ShopOrder[]> {
  const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString();
  const [decals, posters, tees] = await Promise.all([
    supabase.from("decal_orders").select("id, tier, status, amount_cents, created_at, printer_order_id").eq("user_id", userId).gte("created_at", since).then((r) => r.data ?? [], () => []),
    supabase.from("poster_orders").select("id, product, status, amount_cents, created_at, printer_order_id").eq("user_id", userId).gte("created_at", since).then((r) => r.data ?? [], () => []),
    supabase.from("tee_orders").select("id, design, size, variant_id, status, amount_cents, created_at, printer_order_id").eq("user_id", userId).gte("created_at", since).then((r) => r.data ?? [], () => []),
  ]);
  const out: ShopOrder[] = [];
  for (const o of decals) {
    const status = STATUS[o.status];
    if (status) out.push({ id: o.id, kind: "decal", title: `${RANK_LABELS[o.tier as RankTier]} rank decal`, detail: "Die-cut vinyl sticker", status, amountCents: o.amount_cents, createdAt: o.created_at, count: 1, printerOrderId: o.printer_order_id });
  }
  for (const o of posters) {
    const status = STATUS[o.status];
    const product = posterProductById(o.product);
    if (status) out.push({ id: o.id, kind: "poster", title: "Build poster", detail: product?.label ?? "", status, amountCents: o.amount_cents, createdAt: o.created_at, count: 1, printerOrderId: o.printer_order_id });
  }
  out.push(...groupTeeOrders(tees));
  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/** Whether someone has a paid order for a tee design (paid or already at
 * the printer). False when it can't be read, so an error only means the
 * drop's feed slide may show to a buyer, never the reverse. */
export async function hasPaidTeeOrder(supabase: SupabaseClient<Database>, userId: string, designId: TeeDesignId): Promise<boolean> {
  const { data, error } = await supabase
    .from("tee_orders")
    .select("id")
    .eq("user_id", userId)
    .eq("design", designId)
    .in("status", ["paid", "sent_to_printer"])
    .limit(1);
  if (error) return false;
  return data.length > 0;
}
