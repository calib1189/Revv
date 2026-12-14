"use server";

import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { createTeeCheckoutSession } from "@/lib/billing/stripe";
import { merchEnabled, teeById, teeOnSale, teeOrderLine, TEE_BLANKS, TEE_COLOR_INFO } from "@/lib/merch/products";
import { SITE_URL } from "@/lib/site-url";

type Result = { ok: true; url: string } | { ok: false; error: string };

/** Starts a tee order: the design, size, colour, fit, variant and price are looked up
 * here (never trusted from the page), then Stripe's checkout collects
 * payment and the shipping address. */
export async function startTeeOrderAction(designId: string, size: string, color: string, fit: string = "mens"): Promise<Result> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Log in to order a shirt." };
  const supabase = await createClient();
  const profile = await getProfileByUserId(supabase, user.id).catch(() => null);
  if (!merchEnabled(profile?.is_admin ?? false)) return { ok: false, error: "Shirts aren't available yet." };
  const design = teeById(designId);
  if (design && !teeOnSale(design)) return { ok: false, error: "This drop has ended." };
  const line = teeOrderLine(designId, size, color, Date.now(), fit);
  if (!line) return { ok: false, error: "Pick a size and colour." };

  const service = createServiceRoleClient();
  const { data: order, error } = await service
    .from("tee_orders")
    .insert({
      user_id: user.id,
      design: line.design.id,
      size: line.size,
      variant_id: line.variantId,
      amount_cents: line.priceCents,
    })
    .select("id")
    .single();
  if (error || !order) {
    console.error("Tee order not created:", error);
    return { ok: false, error: "Couldn't start your order. Try again." };
  }

  try {
    const session = await createTeeCheckoutSession({
      orderId: order.id,
      name: `SORZA tee: ${line.design.name}${line.fit === "womens" ? " (women's)" : ""}`,
      description: `${TEE_COLOR_INFO[line.color].label}, ${TEE_BLANKS[line.fit].label.toLowerCase()} size ${line.size}. ${TEE_BLANKS[line.fit].name}. Free US shipping.`,
      priceCents: line.priceCents,
      customerEmail: user.email ?? null,
      successUrl: `${SITE_URL}/store?tee=ordered`,
      cancelUrl: `${SITE_URL}/store`,
    });
    await service.from("tee_orders").update({ stripe_session_id: session.id }).eq("id", order.id);
    if (!session.url) return { ok: false, error: "Couldn't start checkout. Try again." };
    return { ok: true, url: session.url };
  } catch (err) {
    console.error("Tee checkout failed:", err);
    await service.from("tee_orders").update({ status: "canceled" }).eq("id", order.id);
    return { ok: false, error: "Couldn't start checkout. Try again." };
  }
}
