import { describe, expect, it } from "vitest";
import {
  bboxAround,
  contactDetails,
  featureToShop,
  joinAddress,
  matchesTags,
  mergeShops,
  nominatimId,
  nominatimSearchUrl,
  nominatimToShop,
  osmPlaceId,
  parseOsmPlaceId,
  photonSearchUrl,
} from "@/lib/shops/osm";

describe("place ids", () => {
  it("round-trips an element's type and number", () => {
    expect(osmPlaceId("way", 42)).toBe("osm-w42");
    expect(parseOsmPlaceId("osm-w42")).toEqual({ type: "way", id: 42 });
    expect(nominatimId("osm-n7")).toBe("N7");
  });
  it("rejects anything else, like an old Google place id", () => {
    expect(parseOsmPlaceId("ChIJ3VxoyfAiJ4YRs6ZYRl0yf68")).toBeNull();
    expect(nominatimId("osm-x1")).toBeNull();
  });
});

describe("photonSearchUrl", () => {
  it("searches inside a box around the viewer, with tag filters", () => {
    const url = new URL(photonSearchUrl("https://photon.komoot.io/api/", { q: "tire", tags: ["shop:tyres"] }, 30, -97, 0.25));
    expect(url.searchParams.get("q")).toBe("tire");
    expect(url.searchParams.getAll("osm_tag")).toEqual(["shop:tyres"]);
    const [minLon, minLat, maxLon, maxLat] = url.searchParams.get("bbox")!.split(",").map(Number);
    expect(minLat).toBeCloseTo(29.75);
    expect(maxLat).toBeCloseTo(30.25);
    expect(minLon).toBeLessThan(-97.25);
    expect(maxLon).toBeGreaterThan(-96.75);
  });
  it("widens the box in longitude away from the equator", () => {
    const [minLon, , maxLon] = bboxAround(60, 0, 0.25).split(",").map(Number);
    expect(maxLon - minLon).toBeCloseTo(1, 1);
  });
});

describe("nominatimSearchUrl", () => {
  it("keeps the fallback search inside the same box", () => {
    const url = new URL(nominatimSearchUrl("https://nominatim.openstreetmap.org/search", "tint", 30, -97, 0.25));
    expect(url.searchParams.get("bounded")).toBe("1");
    const [left, top, right, bottom] = url.searchParams.get("viewbox")!.split(",").map(Number);
    expect(top).toBeCloseTo(30.25);
    expect(bottom).toBeCloseTo(29.75);
    expect(left).toBeLessThan(right);
  });
});

describe("featureToShop", () => {
  const feature = (key: string, value: string, name = "Lone Star Tint") => ({
    geometry: { coordinates: [-97.2, 30.1] as [number, number] },
    properties: { osm_type: "N", osm_id: 5, osm_key: key, osm_value: value, name, housenumber: "12", street: "Main St", city: "Austin", state: "Texas" },
  });
  it("builds a shop with no made-up rating or hours", () => {
    expect(featureToShop(feature("shop", "car_repair"))).toMatchObject({
      placeId: "osm-n5",
      name: "Lone Star Tint",
      address: "12 Main St, Austin, Texas",
      lat: 30.1,
      lng: -97.2,
      rating: null,
      reviewCount: null,
      isOpenNow: null,
    });
  });
  it("drops places that aren't businesses", () => {
    expect(featureToShop(feature("landuse", "industrial", "Furnace exhaust"))).toBeNull();
    expect(featureToShop(feature("amenity", "car_wash"))).not.toBeNull();
  });
});

describe("nominatimToShop", () => {
  it("reads the address and contact details", () => {
    const shop = nominatimToShop({
      osm_type: "way",
      osm_id: 9,
      lat: "30.1",
      lon: "-97.2",
      name: "Discount Tire",
      address: { house_number: "1", road: "Elm St", town: "Round Rock", state: "Texas" },
      extratags: { "contact:website": "discounttire.com", phone: "+1 512 555 0100;+1 512 555 0101" },
    });
    expect(shop).toMatchObject({
      placeId: "osm-w9",
      address: "1 Elm St, Round Rock, Texas",
      websiteUrl: "https://discounttire.com",
      phoneNumber: "+1 512 555 0100",
      rating: null,
    });
  });
});

describe("joinAddress", () => {
  it("is empty when OSM has no address", () => {
    expect(joinAddress({})).toBe("");
    expect(joinAddress({ city: "Waco" })).toBe("Waco");
  });
});

describe("contactDetails", () => {
  it("is empty when OSM has none", () => {
    expect(contactDetails({})).toEqual({ websiteUrl: null, phoneNumber: null });
  });
});

describe("mergeShops", () => {
  it("drops duplicates across searches and sorts nearest first", () => {
    const shop = (placeId: string, name: string, lat: number) => ({
      placeId,
      name,
      address: "",
      lat,
      lng: -97,
      rating: null,
      reviewCount: null,
      isOpenNow: null,
      googleMapsUrl: "",
    });
    const merged = mergeShops([shop("osm-n1", "Far", 30.5), shop("osm-n2", "Near", 30.01), shop("osm-n2", "Near", 30.01), shop("osm-w3", "Near", 30.0101)], 30, -97);
    expect(merged.map((s) => s.placeId)).toEqual(["osm-n2", "osm-n1"]);
  });
});

describe("matchesTags", () => {
  it("passes a key alone, a key and value, or no filter", () => {
    expect(matchesTags("shop", "tyres", ["shop"])).toBe(true);
    expect(matchesTags("shop", "tyres", ["shop:car_repair", "shop:tyres"])).toBe(true);
    expect(matchesTags("shop", "bakery", ["shop:tyres"])).toBe(false);
    expect(matchesTags("office", "company", undefined)).toBe(true);
  });
});
