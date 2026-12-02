import type { PlacesProvider } from "./places-provider";
import { MockPlacesProvider } from "./mock-places-provider";
import { GooglePlacesProvider } from "./google-places-provider";
import { OsmPlacesProvider } from "./osm-places-provider";

/**
 * OpenStreetMap by default: free, no key, nothing to bill. PLACES_PROVIDER
 * swaps it: "google" (needs GOOGLE_PLACES_API_KEY; adds ratings and live
 * hours, billed per search) or "mock" (local dev, honest empty results
 * with the UI's own "not set up" state).
 */
export function getPlacesProvider(): PlacesProvider {
  const choice = process.env.PLACES_PROVIDER;
  if (choice === "mock") return new MockPlacesProvider();
  if (choice === "google") {
    const apiKey = process.env.GOOGLE_PLACES_API_KEY;
    return apiKey ? new GooglePlacesProvider(apiKey) : new MockPlacesProvider();
  }
  return new OsmPlacesProvider();
}
