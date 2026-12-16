// Server-only. Runs when Stripe confirms a tee payment.
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { createPrintfulOrder } from "@/lib/decals/printful";
import { recipientFromSession } from "@/lib/decals/fulfill";
import { createPrintifyOrder } from "@/lib/merch/printify";
import { teeById, teeFitSuffix, teePrintFiles, teeVariant, TEE_BLANKS } from "@/lib/merch/products";
import { SITE_URL } from "@/lib/site-url";

/** Marks the order paid and sends it to the printer. Stripe retries
 * webhooks, so only the first call for an order gets past the
 * awaiting_payment check; a printer failure is saved on the order for an
 * admin to follow up rather than retried blindly: the customer has paid.
 * Returns the order when this call recorded the payment, null for a
 * retry or an unpaid session. */
export async function fulfillTeeOrder(session: Record<string, unknown>, orderId: string): Promise<{ user_id: string; amount_cents: number; design: string; size: string; variant_id: number } | null> {
  if (session.payment_status !== "paid") return null;
  const supabase = createServiceRoleClient();
  const { data: order, error } = await supabase
    .from("tee_orders")
    .update({ status: "paid", stripe_session_id: String(session.id), updated_at: new Date().toISOString() })
    .eq("id", orderId)
    .eq("status", "awaiting_payment")
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!order) return null;

  const fail = async (message: string) => {
    await supabase
      .from("tee_orders")
      .update({ status: "failed", error: message.slice(0, 500), updated_at: new Date().toISOString() })
      .eq("id", order.id);
    return order;
  };

  if (Number(session.amount_total) !== order.amount_cents) return fail(`Paid ${String(session.amount_total)}, expected ${order.amount_cents}.`);
  const design = teeById(order.design);
  if (!design) return fail(`Unknown design ${order.design}.`);
  // The fit and colour are the printer's variant saved on the order, which
  // also picks the print files: the ink that shows on that shirt, sized
  // for that fit's print area.
  const shirt = teeVariant(order.variant_id);
  if (!shirt) return fail(`Unknown shirt variant ${order.variant_id}.`);
  const recipient = recipientFromSession(session);
  if (!recipient) return fail("No complete shipping address on the Stripe session.");

  try {
    // Every tee sold now prints through Printify (see products.ts); the
    // Printful path stays for a blank that names it.
    const printer = TEE_BLANKS[shirt.fit].printer;
    const files = teePrintFiles(design.id, shirt.color, SITE_URL, shirt.fit).map((file) => ({
      ...file,
      // some blanks name their print areas differently (e.g. "front_dtf")
      type: printer.kind === "printify" ? (printer.positions?.[file.type] ?? file.type) : file.type,
    }));
    const label = `SORZA tee: ${design.name}${teeFitSuffix(shirt.fit)} (${order.size})`;
    const printerOrderId =
      printer.kind === "printify"
        ? await createPrintifyOrder({
            orderId: order.id,
            recipient,
            blueprintId: printer.blueprintId,
            printProviderId: printer.printProviderId,
            variantId: order.variant_id,
            files,
            label,
          })
        : await createPrintfulOrder({ orderId: order.id, recipient, files, previewName: label, variantId: order.variant_id });
    await supabase
      .from("tee_orders")
      .update({ status: "sent_to_printer", printer_order_id: printerOrderId, error: null, updated_at: new Date().toISOString() })
      .eq("id", order.id);
  } catch (err) {
    console.error("Tee order not sent to the printer:", err);
    await fail(err instanceof Error ? err.message : String(err));
  }
  return order;
}
