"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { createTeeCheckoutSession } from "@/lib/billing/stripe";
import { merchEnabled, teeFitSuffix, TEE_BLANKS, TEE_COLOR_INFO } from "@/lib/merch/products";
import { checkoutLines, type BagItem } from "@/lib/merch/bag";
import { checkoutReturnUrl } from "@/lib/billing/checkout-return";

type Result = { ok: true; url: string } | { ok: false; error: string };

/** Checks out the shirt bag: every design, size, colour, fit, variant and
 * price is looked up here (never trusted from the page), each shirt gets
 * its own tee_orders row, and one Stripe checkout takes payment and the
 * shipping address for all of them. */
export async function startTeeBagCheckoutAction(bag: BagItem[]): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Log in to order shirts." };
  const supabase = await createClient();
  const profile = await getProfileByUserId(supabase, user.id).catch(() => null);
  if (!merchEnabled(profile?.is_admin ?? false)) return { ok: false, error: "Shirts aren't available yet." };
  const lines = checkoutLines(Array.isArray(bag) ? bag : []);
  if (!lines) return { ok: false, error: "Something in your bag isn't available anymore. Remove it and try again." };

  const service = createServiceRoleClient();
  const { data: orders, error } = await service
    .from("tee_orders")
    .insert(
      lines.flatMap((line) =>
        Array.from({ length: line.quantity }, () => ({
          user_id: user.id,
          design: line.design.id,
          size: line.size,
          variant_id: line.variantId,
          amount_cents: line.priceCents,
        })),
      ),
    )
    .select("id");
  if (error || !orders || orders.length === 0) {
    console.error("Tee orders not created:", error);
    return { ok: false, error: "Couldn't start your order. Try again." };
  }
  const ids = orders.map((o) => o.id);

  try {
    const session = await createTeeCheckoutSession({
      orderIds: ids,
      lines: lines.map((line) => ({
        name: `SORZA tee: ${line.design.name}${teeFitSuffix(line.fit)}`,
        description: `${TEE_COLOR_INFO[line.color].label}, ${TEE_BLANKS[line.fit].label.toLowerCase()} size ${line.size}. ${TEE_BLANKS[line.fit].name}. Free US shipping.`,
        priceCents: line.priceCents,
        quantity: line.quantity,
      })),
      customerEmail: user.email ?? null,
      successUrl: checkoutReturnUrl({ kind: "tee" }, "ordered"),
      cancelUrl: checkoutReturnUrl({ kind: "tee" }, "canceled"),
    });
    // stripe_session_id is unique per row (0113), so the checkout is
    // recorded on the bag's first shirt; the webhook finds every shirt
    // through the session's order_ids.
    const { error: linkError } = await service.from("tee_orders").update({ stripe_session_id: session.id }).eq("id", ids[0]);
    if (linkError) console.error("Tee checkout not linked to its order:", linkError);
    if (!session.url) return { ok: false, error: "Couldn't start checkout. Try again." };
    return { ok: true, url: session.url };
  } catch (err) {
    console.error("Tee checkout failed:", err);
    await service.from("tee_orders").update({ status: "canceled" }).in("id", ids);
    return { ok: false, error: "Couldn't start checkout. Try again." };
  }
}
