/**
 * Car shows from Ticketmaster's Discovery API, the one free, legitimate
 * source of upcoming events with real venues and times. Only events whose
 * name is clearly a car event, with a confirmed start time, are kept:
 * nothing here guesses a time or a place.
 */

export interface ImportedMeet {
  externalId: string;
  title: string;
  startsAt: string;
  timezone: string | null;
  locationName: string;
  lat: number | null;
  lng: number | null;
  url: string;
}

/** What gets searched for. Each result still has to pass isCarEvent. */
export const TICKETMASTER_KEYWORDS = [
  "car show",
  "auto show",
  "cars and coffee",
  "car meet",
  "car cruise",
  "cruise in",
  "hot rod",
  "motor show",
] as const;

const CAR_WORDS =
  /\b(cars?|autos?|autorama|automotive|motor|hot ?rods?|trucks?|lowriders?|jdm|imports?|corvettes?|mustangs?|camaros?|porsches?|exotics?|supercars?|muscle)\b/i;
const EVENT_WORDS = /\b(shows?|meets?|meetup|coffee|expo|cruise|cruise-in|fest|festival|nationals|rally|concours|autorama)\b/i;
// Shows that match the words above but aren't car meets, and Ticketmaster's
// separate parking listings for an event.
const NOT_CAR_EVENTS = /\b(monster|parking|boat|rv|supercross|motocross|motorcycle|tribute|band|tour|derby|tractor)\b|\bthe cars\b/i;

// Car events by name alone, with no car word needed.
const CAR_EVENT_PHRASES = /\bcruise[- ]in\b|\bautorama\b/i;

export function isCarEvent(name: string): boolean {
  if (NOT_CAR_EVENTS.test(name)) return false;
  return CAR_EVENT_PHRASES.test(name) || (CAR_WORDS.test(name) && EVENT_WORDS.test(name));
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Json) : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
function num(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : null;
}

function parseEvent(raw: unknown): ImportedMeet | null {
  const e = obj(raw);
  if (!e) return null;
  const id = str(e.id);
  const name = str(e.name);
  const url = str(e.url);
  if (!id || !name || !url || !url.startsWith("https://") || !isCarEvent(name)) return null;

  const dates = obj(e.dates);
  const start = obj(dates?.start);
  const status = str(obj(dates?.status)?.code);
  if (status === "cancelled" || status === "postponed") return null;
  if (!start || start.noSpecificTime === true || start.timeTBA === true || start.dateTBA === true) return null;
  const dateTime = str(start.dateTime);
  const ms = dateTime ? Date.parse(dateTime) : NaN;
  if (!Number.isFinite(ms)) return null;

  const venues = obj(e._embedded)?.venues;
  const venue = Array.isArray(venues) ? obj(venues[0]) : null;
  const venueName = str(venue?.name);
  if (!venue || !venueName) return null;
  const place = [venueName, str(obj(venue.city)?.name), str(obj(venue.state)?.stateCode)].filter(Boolean).join(", ");
  const location = obj(venue.location);
  const lat = num(location?.latitude);
  const lng = num(location?.longitude);
  const hasCoords = lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

  return {
    externalId: id.slice(0, 100),
    title: name.slice(0, 120),
    startsAt: new Date(ms).toISOString(),
    timezone: str(dates?.timezone),
    locationName: place.slice(0, 200),
    lat: hasCoords ? lat : null,
    lng: hasCoords ? lng : null,
    url: url.slice(0, 500),
  };
}

/** One page of a Discovery API events search, as meets. */
export function parseTicketmasterEvents(response: unknown): ImportedMeet[] {
  const events = obj(obj(response)?._embedded)?.events;
  if (!Array.isArray(events)) return [];
  return events.map(parseEvent).filter((m): m is ImportedMeet => m != null);
}

const DISCOVERY_URL = "https://app.ticketmaster.com/discovery/v2/events.json";
/** The API answers at most 1,000 results per search (size x page). */
const PAGE_SIZE = 200;
const MAX_PAGES = 5;

/** Every upcoming US car event in the next `days`, de-duplicated. Paced
 * under the API's five requests a second. */
export async function fetchTicketmasterCarEvents(apiKey: string, days = 120): Promise<ImportedMeet[]> {
  const startDateTime = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const endDateTime = new Date(Date.now() + days * 864e5).toISOString().replace(/\.\d{3}Z$/, "Z");
  const found = new Map<string, ImportedMeet>();

  for (const keyword of TICKETMASTER_KEYWORDS) {
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const params = new URLSearchParams({
        apikey: apiKey,
        keyword,
        countryCode: "US",
        startDateTime,
        endDateTime,
        size: String(PAGE_SIZE),
        page: String(page),
        sort: "date,asc",
      });
      await new Promise((resolve) => setTimeout(resolve, 250));
      const res = await fetch(`${DISCOVERY_URL}?${params}`);
      if (!res.ok) throw new Error(`Ticketmaster answered ${res.status}`);
      const json: unknown = await res.json();
      for (const meet of parseTicketmasterEvents(json)) found.set(meet.externalId, meet);
      const totalPages = num(obj(obj(json)?.page)?.totalPages) ?? 0;
      if (page + 1 >= totalPages) break;
    }
  }
  return [...found.values()];
}
