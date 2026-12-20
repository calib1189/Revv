import { SITE_URL } from "@/lib/site-url";

/** What a Stripe checkout was for, so /checkout/done knows where to send
 * the buyer afterwards. */
export type CheckoutItem = { kind: "tee" } | { kind: "decal" | "poster"; vehicleId: string };
export type CheckoutOutcome = "ordered" | "canceled";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Stripe's success or cancel URL: always /checkout/done, which works
 * signed out too (the app's in-app browser sheet has no SORZA session). */
export function checkoutReturnUrl(item: CheckoutItem, outcome: CheckoutOutcome): string {
  const params = new URLSearchParams({ item: item.kind, s: outcome });
  if (item.kind !== "tee") params.set("car", item.vehicleId);
  return `${SITE_URL}/checkout/done?${params.toString()}`;
}

/** The in-app page a finished checkout goes back to, or null for a URL
 * nobody built. Only paths built here: the query is anyone's to edit. */
export function checkoutReturnPath(item: string | null, outcome: string | null, car: string | null): string | null {
  if (outcome !== "ordered" && outcome !== "canceled") return null;
  if (item === "tee") return outcome === "ordered" ? "/store?tee=ordered" : "/store?tee=bag";
  if ((item === "decal" || item === "poster") && car && UUID.test(car)) {
    return outcome === "ordered" ? `/garage/${car}?${item}=ordered` : `/garage/${car}`;
  }
  return null;
}
