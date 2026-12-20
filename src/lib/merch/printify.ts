// Server-only. Sends a paid tee order (one or more shirts) to Printify, whose print
// provider (Monster Digital) prints and ships it. Plain REST calls (no SDK).
// Configured with:
//   PRINTIFY_API_TOKEN     a personal access token (Printify: My account →
//                          Connections), with the orders scopes
//   PRINTIFY_SHOP_ID       the Printify shop orders go to (an "API" shop)
//   PRINTIFY_AUTO_SEND     "true" sends orders straight to production;
//                          otherwise they wait in Printify, on hold, for a
//                          person to approve
// The order names the shirt and its print files directly (blueprint, print
// provider, variant, print areas), so nothing has to be set up as a
// product in Printify first.

import type { PrintRecipient } from "@/lib/decals/printful";

const API = "https://api.printify.com/v1";

export function printifyAccount() {
  const token = process.env.PRINTIFY_API_TOKEN;
  // SORZA's one Printify shop; the env var only overrides it.
  const shopId = process.env.PRINTIFY_SHOP_ID || "30140502";
  if (!token) return null;
  return { token, shopId, autoSend: process.env.PRINTIFY_AUTO_SEND === "true" };
}

export interface PrintifyLineItem {
  blueprintId: number;
  printProviderId: number;
  variantId: number;
  /** One file per placement: front, back. */
  files: { type: string; url: string }[];
}

export interface PrintifyOrderInput {
  /** Our id for the order (the first shirt's tee_orders id). */
  orderId: string;
  recipient: PrintRecipient;
  /** Each shirt, one per line; several ship together in one package. */
  items: PrintifyLineItem[];
  label: string;
}

/** "Ada Lovelace" → first "Ada", last "Lovelace"; one word goes in first. */
export function splitName(name: string): { first_name: string; last_name: string } {
  const parts = name.trim().split(/\s+/);
  const first = parts.shift() ?? "";
  return { first_name: first, last_name: parts.join(" ") };
}

/** The request body for Printify's create-order call. */
export function printifyOrderBody(input: PrintifyOrderInput) {
  const r = input.recipient;
  return {
    external_id: input.orderId,
    label: input.label,
    line_items: input.items.map((item) => ({
      blueprint_id: item.blueprintId,
      print_provider_id: item.printProviderId,
      variant_id: item.variantId,
      quantity: 1,
      print_areas: Object.fromEntries(item.files.map((f) => [f.type, f.url])),
    })),
    // 1 is Printify's standard shipping, the rate the prices assume.
    shipping_method: 1,
    send_shipping_notification: true,
    address_to: {
      ...splitName(r.name),
      ...(r.email ? { email: r.email } : {}),
      country: r.countryCode,
      region: r.stateCode,
      address1: r.address1,
      ...(r.address2 ? { address2: r.address2 } : {}),
      city: r.city,
      zip: r.zip,
    },
  };
}

async function call(path: string, token: string, body: unknown): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": "SORZA" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const message = typeof json?.message === "string" ? json.message : typeof json?.error === "string" ? json.error : "request failed";
    throw new Error(`Printify ${res.status}: ${message}`);
  }
  return json;
}

/** Creates the Printify order, sends it to production when
 * PRINTIFY_AUTO_SEND is on, and returns its id. */
export async function createPrintifyOrder(input: PrintifyOrderInput): Promise<string> {
  if (input.items.length === 0 || input.items.some((item) => item.files.length === 0)) throw new Error("No print file for the order.");
  const account = printifyAccount();
  if (!account) throw new Error("Printify is not configured.");
  const created = await call(`/shops/${account.shopId}/orders.json`, account.token, printifyOrderBody(input));
  const id = typeof created?.id === "string" || typeof created?.id === "number" ? String(created.id) : null;
  if (!id) throw new Error("Printify: order not created");
  if (account.autoSend) await call(`/shops/${account.shopId}/orders/${id}/send_to_production.json`, account.token, {});
  return id;
}
