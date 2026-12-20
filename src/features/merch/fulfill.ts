// Server-only. Runs when Stripe confirms a tee payment.
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { createPrintfulOrder } from "@/lib/decals/printful";
import { recipientFromSession } from "@/lib/decals/fulfill";
import { createPrintifyOrder } from "@/lib/merch/printify";
import { teeById, teeFitSuffix, teePrintFiles, teeVariant, TEE_BLANKS, type TeeDesign, type TeeColor, type TeeFit } from "@/lib/merch/products";
import { SITE_URL } from "@/lib/site-url";

export interface PaidTee {
  id: string;
  user_id: string;
  amount_cents: number;
  design: string;
  size: string;
  variant_id: number;
}

/** Marks a checkout's shirts paid (one tee_orders row each, from the bag)
 * and sends them to the printer as one order, so they ship together.
 * Stripe retries webhooks, so only the first call gets past the
 * awaiting_payment check; a printer failure is saved on the orders for an
 * admin to follow up rather than retried blindly: the customer has paid.
 * Returns the shirts when this call recorded the payment, null for a
 * retry or an unpaid session. */
export async function fulfillTeeOrders(session: Record<string, unknown>, orderIds: string[]): Promise<PaidTee[] | null> {
  if (session.payment_status !== "paid" || orderIds.length === 0) return null;
  const supabase = createServiceRoleClient();
  const { data: orders, error } = await supabase
    .from("tee_orders")
    // Not stripe_session_id: it's unique per row (0113), and every shirt of
    // a bag shares one session; the action already saved it on the first.
    .update({ status: "paid", updated_at: new Date().toISOString() })
    .in("id", orderIds)
    .eq("status", "awaiting_payment")
    .select("*");
  if (error) throw error;
  if (!orders || orders.length === 0) return null;
  // Printify's own order id is per checkout; the first shirt's id names it.
  orders.sort((a, b) => orderIds.indexOf(a.id) - orderIds.indexOf(b.id));
  const ids = orders.map((o) => o.id);

  const fail = async (message: string) => {
    await supabase
      .from("tee_orders")
      .update({ status: "failed", error: message.slice(0, 500), updated_at: new Date().toISOString() })
      .in("id", ids);
    return orders;
  };

  if (orders.length !== orderIds.length) return fail(`Only ${orders.length} of ${orderIds.length} shirts were awaiting payment.`);
  const expected = orders.reduce((sum, o) => sum + o.amount_cents, 0);
  if (Number(session.amount_total) !== expected) return fail(`Paid ${String(session.amount_total)}, expected ${expected}.`);
  const recipient = recipientFromSession(session);
  if (!recipient) return fail("No complete shipping address on the Stripe session.");

  // Each shirt's fit and colour are the printer's variant saved on it,
  // which also picks the print files: the ink that shows on that shirt,
  // sized for that fit's print area.
  const shirts: { design: TeeDesign; fit: TeeFit; color: TeeColor; variantId: number; size: string }[] = [];
  for (const order of orders) {
    const design = teeById(order.design);
    if (!design) return fail(`Unknown design ${order.design}.`);
    const shirt = teeVariant(order.variant_id);
    if (!shirt) return fail(`Unknown shirt variant ${order.variant_id}.`);
    shirts.push({ design, ...shirt, variantId: order.variant_id, size: order.size });
  }

  try {
    const printers = new Set(shirts.map((s) => TEE_BLANKS[s.fit].printer.kind));
    const label =
      shirts.length === 1
        ? `SORZA tee: ${shirts[0].design.name}${teeFitSuffix(shirts[0].fit)} (${shirts[0].size})`
        : `SORZA tees (${shirts.length}): ${shirts.map((s) => `${s.design.name}${teeFitSuffix(s.fit)} ${s.size}`).join(", ")}`;
    let printerOrderId: string;
    if (printers.size === 1 && printers.has("printify")) {
      // Every tee sold now prints through Printify (see products.ts).
      printerOrderId = await createPrintifyOrder({
        orderId: ids[0],
        recipient,
        label: label.slice(0, 200),
        items: shirts.map((s) => {
          const printer = TEE_BLANKS[s.fit].printer;
          if (printer.kind !== "printify") throw new Error("Mixed printers.");
          return {
            blueprintId: printer.blueprintId,
            printProviderId: printer.printProviderId,
            variantId: s.variantId,
            // some blanks name their print areas differently (e.g. "front_dtf")
            files: teePrintFiles(s.design.id, s.color, SITE_URL, s.fit).map((file) => ({ ...file, type: printer.positions?.[file.type] ?? file.type })),
          };
        }),
      });
    } else if (shirts.length === 1) {
      // The Printful path stays for a single shirt on a blank that names it.
      const s = shirts[0];
      printerOrderId = await createPrintfulOrder({ orderId: ids[0], recipient, files: teePrintFiles(s.design.id, s.color, SITE_URL, s.fit), previewName: label, variantId: s.variantId });
    } else {
      throw new Error("A multi-shirt order can only go to Printify.");
    }
    await supabase
      .from("tee_orders")
      .update({ status: "sent_to_printer", printer_order_id: printerOrderId, error: null, updated_at: new Date().toISOString() })
      .in("id", ids);
  } catch (err) {
    console.error("Tee order not sent to the printer:", err);
    await fail(err instanceof Error ? err.message : String(err));
  }
  return orders;
}
