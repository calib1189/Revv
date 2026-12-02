import type { PlacesProvider, Shop, ShopCategoryId, ShopDetailsResponse, ShopSearchResponse } from "./places-provider";
import {
  CATEGORY_SEARCHES,
  QUERY_BOX_DEGREES,
  SEARCH_BOX_DEGREES,
  featureToShop,
  isBusiness,
  matchesTags,
  mergeShops,
  nominatimId,
  nominatimSearchUrl,
  nominatimToShop,
  photonSearchUrl,
  type NominatimPlace,
  type PhotonFeature,
  type PhotonSearch,
} from "@/lib/shops/osm";

/** Photon: OpenStreetMap search by Komoot. Free, no key, fair use;
 * results are cached 24h per area and category (lib/db/places-cache.ts),
 * so SORZA asks rarely. */
const PHOTON_URL = "https://photon.komoot.io/api/";
/** Nominatim: OpenStreetMap's own lookup, for a shop page's phone and
 * website. Its policy asks for an identifying User-Agent and light use. */
const NOMINATIM_LOOKUP_URL = "https://nominatim.openstreetmap.org/lookup";
const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "SORZA/1.0 (+https://sorza.net)";

/** Shops from OpenStreetMap: real local businesses mapped by the OSM
 * community. No star ratings or live hours (OSM doesn't keep them), so
 * those stay empty rather than guessed. */
export class OsmPlacesProvider implements PlacesProvider {
  async searchNearbyShops({ lat, lng, category }: { lat: number; lng: number; category: ShopCategoryId }): Promise<ShopSearchResponse> {
    return { shops: await searchAll(CATEGORY_SEARCHES[category], lat, lng, SEARCH_BOX_DEGREES), isMock: false };
  }

  async searchShopsByQuery({ lat, lng, query }: { lat: number; lng: number; query: string }): Promise<ShopSearchResponse> {
    const q = query.trim();
    if (!q) return { shops: [], isMock: false };
    return { shops: await searchAll([{ q }], lat, lng, QUERY_BOX_DEGREES), isMock: false };
  }

  async searchShopsInLocationText({ locationText, category }: { locationText: string; category: ShopCategoryId }): Promise<ShopSearchResponse> {
    const point = await geocode(locationText);
    if (!point) return { shops: [], isMock: false };
    return this.searchNearbyShops({ lat: point.lat, lng: point.lng, category });
  }

  async getShopDetails(placeId: string): Promise<ShopDetailsResponse> {
    const id = nominatimId(placeId);
    if (!id) return { shop: null, isMock: false };
    const url = `${NOMINATIM_LOOKUP_URL}?format=jsonv2&addressdetails=1&extratags=1&osm_ids=${id}`;
    const request = () =>
      fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(10_000) });
    let response = await request();
    // Busy: one short wait, then once more.
    if (!response.ok && response.status !== 404) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      response = await request();
    }
    if (!response.ok) throw new Error(`Nominatim lookup failed (${response.status})`);
    const [place] = (await response.json()) as NominatimPlace[];
    return { shop: place ? nominatimToShop(place) : null, isMock: false };
  }
}

async function photon(search: PhotonSearch, lat: number, lng: number, degrees: number): Promise<PhotonFeature[]> {
  const url = photonSearchUrl(PHOTON_URL, search, lat, lng, degrees);
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(6_000),
    });
    // Photon's public server sheds bursts with a 503; one short wait
    // usually clears it.
    if (response.status === 503 && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }
    if (!response.ok) throw new Error(`Photon failed (${response.status})`);
    const data = (await response.json()) as { features?: PhotonFeature[] };
    return data.features ?? [];
  }
}

/** The same search on Nominatim, for when Photon is down or busy.
 * Nominatim allows one request a second, so callers space these out. */
async function nominatimSearch(search: PhotonSearch, lat: number, lng: number, degrees: number): Promise<Shop[]> {
  const response = await fetch(nominatimSearchUrl(NOMINATIM_SEARCH_URL, search.q, lat, lng, degrees), {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Nominatim search failed (${response.status})`);
  const places = (await response.json()) as NominatimPlace[];
  return places.flatMap((place) => {
    if (!isBusiness(place.category, place.type) || !matchesTags(place.category, place.type, search.tags)) return [];
    const shop = nominatimToShop(place);
    return shop ? [shop] : [];
  });
}

async function photonShops(search: PhotonSearch, lat: number, lng: number, degrees: number): Promise<Shop[]> {
  return (await photon(search, lat, lng, degrees)).flatMap((feature) => {
    const shop = featureToShop(feature);
    return shop ? [shop] : [];
  });
}

/** A category's searches one after another (both servers are shared and
 * free; a burst gets refused), merged. Photon first; once it fails, the
 * rest go to Nominatim a second apart. One search failing still shows the
 * rest; all of them failing is an error (so the page says shops can't
 * load, not "nothing nearby"). */
async function searchAll(searches: PhotonSearch[], lat: number, lng: number, degrees: number): Promise<Shop[]> {
  const shops: Shop[] = [];
  let failure: unknown = null;
  let succeeded = 0;
  let usedNominatim = false;
  for (const search of searches) {
    try {
      if (photonUp()) {
        try {
          shops.push(...(await photonShops(search, lat, lng, degrees)));
          succeeded++;
          continue;
        } catch {
          markPhotonDown();
        }
      }
      if (usedNominatim) await new Promise((resolve) => setTimeout(resolve, 1100));
      usedNominatim = true;
      shops.push(...(await nominatimSearch(search, lat, lng, degrees)));
      succeeded++;
    } catch (error) {
      failure = error;
    }
  }
  if (succeeded === 0) throw failure ?? new Error("Shop search failed");
  return mergeShops(shops, lat, lng);
}

/** After Photon fails, this server instance skips it for a while instead
 * of making every search wait out its timeout first. */
let photonDownUntil = 0;
function photonUp(): boolean {
  return Date.now() >= photonDownUntil;
}
function markPhotonDown(): void {
  photonDownUntil = Date.now() + 10 * 60_000;
}

/** A typed-in city, zip or address to a point: Photon, else Nominatim. */
async function geocode(text: string): Promise<{ lat: number; lng: number } | null> {
  const q = text.trim();
  if (!q) return null;
  if (photonUp()) {
    try {
      const response = await fetch(`${PHOTON_URL}?q=${encodeURIComponent(q)}&limit=1&lang=en`, {
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
        signal: AbortSignal.timeout(6_000),
      });
      if (!response.ok) throw new Error(`Photon geocode failed (${response.status})`);
      const data = (await response.json()) as { features?: PhotonFeature[] };
      const [lng, lat] = data.features?.[0]?.geometry?.coordinates ?? [];
      return lat != null && lng != null ? { lat, lng } : null;
    } catch {
      markPhotonDown();
    }
  }
  const response = await fetch(`${NOMINATIM_SEARCH_URL}?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Nominatim geocode failed (${response.status})`);
  const [place] = (await response.json()) as NominatimPlace[];
  const lat = Number(place?.lat);
  const lng = Number(place?.lon);
  return place && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}
