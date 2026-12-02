import { describe, expect, it } from "vitest";
import { isCarEvent, parseTicketmasterEvents } from "@/lib/meetups/ticketmaster";

function event(overrides: Record<string, unknown> = {}) {
  return {
    id: "G5vYZ9abc",
    name: "Houston Autorama Car Show",
    url: "https://www.ticketmaster.com/event/G5vYZ9abc",
    dates: {
      start: { localDate: "2027-02-20", localTime: "10:00:00", dateTime: "2027-02-20T16:00:00Z" },
      timezone: "America/Chicago",
      status: { code: "onsale" },
    },
    _embedded: {
      venues: [
        {
          name: "NRG Center",
          city: { name: "Houston" },
          state: { stateCode: "TX" },
          location: { latitude: "29.6847", longitude: "-95.4107" },
        },
      ],
    },
    ...overrides,
  };
}

const page = (...events: unknown[]) => ({ _embedded: { events } });

describe("isCarEvent", () => {
  it.each([
    "Houston Autorama Car Show",
    "Cars & Coffee Dallas",
    "Cars and Coffee",
    "New York International Auto Show",
    "Goodguys Lone Star Nationals Hot Rod Show",
    "JDM Meet Night",
    "Spring Cruise-In",
  ])("accepts %s", (name) => {
    expect(isCarEvent(name)).toBe(true);
  });

  it.each([
    "Monster Jam",
    "Monster Truck Show",
    "Parking: Auto Show",
    "Boat & Motor Show",
    "Taylor Swift | The Eras Tour",
    "Supercross Motorcycle Show",
    "The Cars (tribute band) Show",
  ])("rejects %s", (name) => {
    expect(isCarEvent(name)).toBe(false);
  });
});

describe("parseTicketmasterEvents", () => {
  it("turns a car show into a meet with its real venue and time", () => {
    expect(parseTicketmasterEvents(page(event()))).toEqual([
      {
        externalId: "G5vYZ9abc",
        title: "Houston Autorama Car Show",
        startsAt: "2027-02-20T16:00:00.000Z",
        timezone: "America/Chicago",
        locationName: "NRG Center, Houston, TX",
        lat: 29.6847,
        lng: -95.4107,
        url: "https://www.ticketmaster.com/event/G5vYZ9abc",
      },
    ]);
  });

  it("skips events that aren't car events", () => {
    expect(parseTicketmasterEvents(page(event({ name: "Monster Jam" })))).toEqual([]);
  });

  it("skips events without a confirmed start time rather than guessing one", () => {
    const noTime = event({
      dates: { start: { localDate: "2027-02-20", noSpecificTime: true }, status: { code: "onsale" } },
    });
    expect(parseTicketmasterEvents(page(noTime))).toEqual([]);
  });

  it("skips cancelled and postponed events", () => {
    for (const code of ["cancelled", "postponed"]) {
      const e = event();
      expect(
        parseTicketmasterEvents(page({ ...e, dates: { ...e.dates, status: { code } } })),
      ).toEqual([]);
    }
  });

  it("keeps a venue without coordinates, just with no distance", () => {
    const e = event();
    const venue = { name: "Fairgrounds", city: { name: "Tulsa" }, state: { stateCode: "OK" } };
    const [meet] = parseTicketmasterEvents(page({ ...e, _embedded: { venues: [venue] } }));
    expect(meet.locationName).toBe("Fairgrounds, Tulsa, OK");
    expect(meet.lat).toBeNull();
    expect(meet.lng).toBeNull();
  });

  it("skips events with no venue or a non-https link", () => {
    expect(parseTicketmasterEvents(page(event({ _embedded: { venues: [] } })))).toEqual([]);
    expect(parseTicketmasterEvents(page(event({ url: "http://example.com" })))).toEqual([]);
  });

  it("returns nothing for an empty or malformed response", () => {
    expect(parseTicketmasterEvents({})).toEqual([]);
    expect(parseTicketmasterEvents(null)).toEqual([]);
    expect(parseTicketmasterEvents(page({ id: 5 }))).toEqual([]);
  });
});
