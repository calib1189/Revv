import type { Shop, ShopCategoryId } from "@/lib/providers/places-provider";

/** Pure helpers for the OpenStreetMap shop search (osm-places-provider.ts).
 * Searches go to Photon (OpenStreetMap search, fast, no key) inside a box
 * around the viewer; a shop's own page reads its phone and website from
 * Nominatim (OpenStreetMap's lookup). Free, open data, no bill. OSM keeps
 * no star ratings or live open/closed status, so those stay null (never
 * guessed). */

/** Half the search box's width in degrees: about 17 miles of latitude. */
export const SEARCH_BOX_DEGREES = 0.25;
/** Wider, for finding your own shop by name. */
export const QUERY_BOX_DEGREES = 0.4;
export const MAX_RESULTS = 30;

type OsmType = "node" | "way" | "relation";
const TYPE_LETTER: Record<OsmType, string> = { node: "n", way: "w", relation: "r" };
const LETTER_TYPE: Record<string, OsmType> = { n: "node", w: "way", r: "relation" };

/** "osm-n123": URL-safe, and never confused with an old Google place id. */
export function osmPlaceId(type: OsmType, id: number): string {
  return `osm-${TYPE_LETTER[type]}${id}`;
}

export function parseOsmPlaceId(placeId: string): { type: OsmType; id: number } | null {
  const match = /^osm-([nwr])(\d{1,15})$/.exec(placeId);
  if (!match) return null;
  return { type: LETTER_TYPE[match[1]], id: Number(match[2]) };
}

/** Nominatim's lookup id for a place: "N123". */
export function nominatimId(placeId: string): string | null {
  const ref = parseOsmPlaceId(placeId);
  return ref ? `${TYPE_LETTER[ref.type].toUpperCase()}${ref.id}` : null;
}

export interface PhotonSearch {
  q: string;
  /** Photon osm_tag filters ("shop", "shop:tyres"); none means any
   * business kind (checked again on the results). */
  tags?: string[];
}

/** For words that mean other things too ("wheels", "performance"). */
const AUTO_SHOPS = ["shop:car_repair", "shop:car_parts", "shop:tyres", "shop:car", "craft:car_repair"];

/** Each category as a few searches run together and merged. OSM tags a
 * shop by what it is (shop=car_repair, shop=tyres); specialists are
 * mostly only findable by name, so the words do most of the work. */
export const CATEGORY_SEARCHES: Record<ShopCategoryId, PhotonSearch[]> = {
  repair: [
    { q: "auto repair", tags: ["shop:car_repair"] },
    { q: "automotive", tags: ["shop:car_repair"] },
  ],
  body_shop: [{ q: "collision" }, { q: "body shop" }],
  tint: [{ q: "window tint" }, { q: "tint" }],
  exhaust: [{ q: "exhaust" }, { q: "muffler" }],
  tires_wheels: [{ q: "tire", tags: ["shop:tyres"] }, { q: "tires" }, { q: "wheels", tags: AUTO_SHOPS }],
  performance: [{ q: "performance", tags: AUTO_SHOPS }, { q: "motorsports" }, { q: "tuning", tags: AUTO_SHOPS }],
  detailing: [{ q: "detailing" }, { q: "auto detail" }],
  audio: [{ q: "car audio" }, { q: "car stereo" }],
};

/** Nominatim's search inside the same box: the fallback when Photon is
 * busy. */
export function nominatimSearchUrl(base: string, q: string, lat: number, lng: number, degrees: number): string {
  const [minLon, minLat, maxLon, maxLat] = bboxAround(lat, lng, degrees).split(",");
  const params = new URLSearchParams({
    q,
    format: "jsonv2",
    addressdetails: "1",
    limit: "40",
    bounded: "1",
    viewbox: [minLon, maxLat, maxLon, minLat].join(","),
  });
  return `${base}?${params.toString()}`;
}

/** Photon's bbox: minLon,minLat,maxLon,maxLat. */
export function bboxAround(lat: number, lng: number, degrees: number): string {
  const lngDegrees = degrees / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  return [lng - lngDegrees, lat - degrees, lng + lngDegrees, lat + degrees].map((n) => n.toFixed(4)).join(",");
}

export function photonSearchUrl(base: string, search: PhotonSearch, lat: number, lng: number, degrees: number): string {
  const params = new URLSearchParams({
    q: search.q,
    bbox: bboxAround(lat, lng, degrees),
    lat: lat.toFixed(5),
    lon: lng.toFixed(5),
    limit: "50",
    lang: "en",
  });
  for (const tag of search.tags ?? []) params.append("osm_tag", tag);
  return `${base}?${params.toString()}`;
}

export interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_type?: string;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    housenumber?: string;
    street?: string;
    city?: string;
    state?: string;
  };
}

/** Kinds of places that can be a shop. Photon matches words anywhere, so
 * "exhaust" also finds a factory's exhaust stack; those are dropped. */
export function isBusiness(key: string | undefined, value: string | undefined): boolean {
  if (key === "shop" || key === "craft") return true;
  return key === "amenity" && (value === "car_wash" || value === "vehicle_inspection");
}

/** Whether a place passes a search's tag filters ("shop" or
 * "shop:tyres"); no filters passes everything. Photon applies them
 * itself; the Nominatim fallback checks here. */
export function matchesTags(key: string | undefined, value: string | undefined, tags: readonly string[] | undefined): boolean {
  if (!tags?.length) return true;
  return tags.some((tag) => {
    const [k, v] = tag.split(":");
    return k === key && (v === undefined || v === value);
  });
}

/** "1200 Main St, Austin, TX"; empty when OSM has no address. */
export function joinAddress(parts: { housenumber?: string; street?: string; city?: string; state?: string }): string {
  const street = [parts.housenumber, parts.street].filter(Boolean).join(" ");
  const region = [parts.city, parts.state].filter(Boolean).join(", ");
  return [street, region].filter(Boolean).join(", ");
}

/** A Google Maps search link for the spot (a plain link, no API, no
 * cost): the name and address when there is one, else the coordinates. */
export function mapsUrl(name: string, address: string, lat: number, lng: number): string {
  const query = address ? `${name}, ${address}` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function shopFrom(type: OsmType, id: number, name: string, address: string, lat: number, lng: number): Shop {
  return {
    placeId: osmPlaceId(type, id),
    name,
    address,
    lat,
    lng,
    rating: null,
    reviewCount: null,
    isOpenNow: null,
    googleMapsUrl: mapsUrl(name, address, lat, lng),
  };
}

export function featureToShop(feature: PhotonFeature): Shop | null {
  const p = feature.properties ?? {};
  const [lng, lat] = feature.geometry?.coordinates ?? [];
  const type = LETTER_TYPE[(p.osm_type ?? "").toLowerCase()];
  const name = p.name?.trim();
  if (!type || p.osm_id == null || !name || lat == null || lng == null) return null;
  if (!isBusiness(p.osm_key, p.osm_value)) return null;
  return shopFrom(type, p.osm_id, name, joinAddress(p), lat, lng);
}

export interface NominatimPlace {
  osm_type?: string;
  osm_id?: number;
  lat?: string;
  lon?: string;
  name?: string;
  /** jsonv2's osm key and value ("shop", "tyres"). */
  category?: string;
  type?: string;
  address?: Record<string, string>;
  extratags?: Record<string, string>;
}

/** A shop from Nominatim's lookup, with its phone and website when OSM
 * has them. */
export function nominatimToShop(place: NominatimPlace): (Shop & { websiteUrl: string | null; phoneNumber: string | null }) | null {
  const type = (["node", "way", "relation"] as const).find((t) => t === place.osm_type);
  const lat = Number(place.lat);
  const lng = Number(place.lon);
  const name = place.name?.trim();
  if (!type || place.osm_id == null || !name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = place.address ?? {};
  const address = joinAddress({
    housenumber: a.house_number,
    street: a.road,
    city: a.city ?? a.town ?? a.village ?? a.hamlet,
    state: a.state,
  });
  return { ...shopFrom(type, place.osm_id, name, address, lat, lng), ...contactDetails(place.extratags ?? {}) };
}

export function contactDetails(tags: Record<string, string>): { websiteUrl: string | null; phoneNumber: string | null } {
  const website = tags.website ?? tags["contact:website"] ?? tags.url ?? null;
  const phone = tags.phone ?? tags["contact:phone"] ?? null;
  return {
    websiteUrl: website && /^https?:\/\//i.test(website) ? website : website ? `https://${website}` : null,
    phoneNumber: phone ? phone.split(";")[0].trim() : null,
  };
}

function milesBetween(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
}

/** Each shop once (several searches find the same one, and a shop mapped
 * as both a point and a building comes back twice), nearest first. */
export function mergeShops(shops: readonly Shop[], lat: number, lng: number, limit = MAX_RESULTS): Shop[] {
  const seen = new Set<string>();
  const unique: Shop[] = [];
  for (const shop of shops) {
    const key = `${shop.name.toLowerCase()}|${shop.lat.toFixed(3)}|${shop.lng.toFixed(3)}`;
    if (seen.has(shop.placeId) || seen.has(key)) continue;
    seen.add(shop.placeId);
    seen.add(key);
    unique.push(shop);
  }
  return unique
    .sort((a, b) => milesBetween(lat, lng, a.lat, a.lng) - milesBetween(lat, lng, b.lat, b.lng))
    .slice(0, limit);
}
