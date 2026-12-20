// Server-only fetchers plus pure parsers. Where a printed order is, read
// live from the printer that has it (Printify for tees, Printful for
// decals and posters) each time someone opens their orders, so nothing
// has to be set up or kept in sync: no webhook, no stored status.

import { printfulAccount } from "@/lib/decals/printful";
import { printifyAccount } from "@/lib/merch/printify";

export type TrackingStage = "printing" | "shipped" | "delivered" | "canceled";

export interface Tracking {
  stage: TrackingStage;
  carrier: string | null;
  number: string | null;
  url: string | null;
  /** ISO dates. */
  shippedAt: string | null;
  deliveredAt: string | null;
  /** The printer's estimate, while it's on its way. */
  estimatedDeliveryAt: string | null;
}

type Json = Record<string, unknown>;

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v.filter((x): x is Json => typeof x === "object" && x !== null) : []);

/** Printify's "2026-12-20 16:36:28+00:00" or an ISO string → ISO. */
function isoDate(v: unknown): string | null {
  const s = str(v);
  if (!s) return null;
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T"));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Printful's unix seconds → ISO. */
function unixDate(v: unknown): string | null {
  return typeof v === "number" && v > 0 ? new Date(v * 1000).toISOString() : null;
}

const CARRIERS: Record<string, string> = { usps: "USPS", ups: "UPS", fedex: "FedEx", dhl: "DHL", dhl_ecommerce: "DHL" };
export function carrierName(code: string | null): string | null {
  if (!code) return null;
  return CARRIERS[code.toLowerCase()] ?? code.toUpperCase();
}

function latest(dates: (string | null)[]): string | null {
  const real = dates.filter((d): d is string => d !== null).sort();
  return real.length ? real[real.length - 1] : null;
}

/** A Printify order (GET /shops/{id}/orders/{id}.json) → where it is. */
export function printifyTracking(order: Json): Tracking {
  const status = str(order.status);
  const shipments = list(order.shipments);
  const items = list(order.line_items);
  const shipment = shipments[shipments.length - 1];
  const delivered = shipments.length > 0 && shipments.every((s) => str(s.delivered_at));
  const shipped = shipments.length > 0 || status === "fulfilled" || status === "partially-fulfilled";
  const stage: TrackingStage = status === "canceled" ? "canceled" : delivered ? "delivered" : shipped ? "shipped" : "printing";
  return {
    stage,
    carrier: carrierName(str(shipment?.carrier)),
    number: str(shipment?.number),
    url: str(shipment?.url),
    shippedAt: latest(items.map((i) => isoDate(i.shipped_at) ?? isoDate(i.fulfilled_at))),
    deliveredAt: delivered ? latest(shipments.map((s) => isoDate(s.delivered_at))) : null,
    estimatedDeliveryAt: stage === "printing" || stage === "shipped" ? latest(items.map((i) => isoDate(i.estimated_delivery_at))) : null,
  };
}

/** A Printful order (GET /orders/{id}, its result) → where it is. */
export function printfulTracking(order: Json): Tracking {
  const status = str(order.status);
  const shipments = list(order.shipments);
  const shipment = shipments[shipments.length - 1];
  const delivered = shipments.length > 0 && shipments.every((s) => unixDate(s.delivered_at));
  const shipped = shipments.length > 0 || status === "fulfilled" || status === "partial";
  const stage: TrackingStage = status === "canceled" ? "canceled" : delivered ? "delivered" : shipped ? "shipped" : "printing";
  return {
    stage,
    carrier: carrierName(str(shipment?.carrier)),
    number: str(shipment?.tracking_number),
    url: str(shipment?.tracking_url),
    shippedAt: latest(shipments.map((s) => unixDate(s.shipped_at))),
    deliveredAt: delivered ? latest(shipments.map((s) => unixDate(s.delivered_at))) : null,
    estimatedDeliveryAt: null,
  };
}

/** Only links to a carrier's page over https open; anything else is dropped. */
export function safeTrackingUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

// A printer's status moves over days, so a few minutes' cache keeps the
// Orders sheet quick and the printers' rate limits far away.
const CACHE = { next: { revalidate: 300 } } as const;

async function getJson(url: string, headers: Record<string, string>): Promise<Json | null> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000), ...CACHE }).catch(() => null);
  if (!res?.ok) return null;
  const json: unknown = await res.json().catch(() => null);
  return typeof json === "object" && json !== null ? (json as Json) : null;
}

function finish(t: Tracking): Tracking {
  return { ...t, url: safeTrackingUrl(t.url) };
}

export async function fetchPrintifyTracking(printerOrderId: string): Promise<Tracking | null> {
  const account = printifyAccount();
  if (!account || !/^[a-f0-9]{24}$/i.test(printerOrderId)) return null;
  const order = await getJson(`https://api.printify.com/v1/shops/${account.shopId}/orders/${printerOrderId}.json`, {
    Authorization: `Bearer ${account.token}`,
    "User-Agent": "SORZA",
  });
  return order ? finish(printifyTracking(order)) : null;
}

export async function fetchPrintfulTracking(printerOrderId: string): Promise<Tracking | null> {
  const account = printfulAccount();
  if (!account || !/^\d+$/.test(printerOrderId)) return null;
  const body = await getJson(`https://api.printful.com/orders/${printerOrderId}`, {
    Authorization: `Bearer ${account.token}`,
    ...(account.storeId ? { "X-PF-Store-Id": account.storeId } : {}),
  });
  const result = body?.result;
  return typeof result === "object" && result !== null ? finish(printfulTracking(result as Json)) : null;
}
