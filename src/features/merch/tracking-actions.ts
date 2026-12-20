"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { listMyShopOrders, printerFor } from "@/lib/db/shop-orders";
import { fetchPrintfulTracking, fetchPrintifyTracking, type Tracking } from "@/lib/merch/tracking";

/** Where each of your orders at a printer is, keyed by order id. Reads
 * your own orders (RLS) first, so only their printer ids are looked up;
 * an order the printer can't be asked about is left out and keeps its
 * saved status. */
export async function trackMyOrdersAction(): Promise<Record<string, Tracking>> {
  const user = await getCurrentUser();
  if (!user) return {};
  const supabase = await createClient();
  const orders = await listMyShopOrders(supabase, user.id).catch(() => []);
  const atPrinter = orders.filter((o) => o.status === "printing" && o.printerOrderId).slice(0, 20);
  const found = await Promise.all(
    atPrinter.map(async (o) => {
      const id = o.printerOrderId as string;
      const printer = printerFor(id);
      const tracking = printer === "printify" ? await fetchPrintifyTracking(id) : printer === "printful" ? await fetchPrintfulTracking(id) : null;
      return [o.id, tracking] as const;
    }),
  );
  return Object.fromEntries(found.filter((entry): entry is readonly [string, Tracking] => entry[1] !== null));
}
