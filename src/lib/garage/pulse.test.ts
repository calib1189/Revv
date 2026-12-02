import { describe, expect, it } from "vitest";
import {
  buildRow,
  crewRow,
  greetingFor,
  hasNews,
  meetRow,
  pulseFirstName,
  ratingsRow,
  rankRow,
  type PulseRow,
} from "./pulse";

describe("greetingFor", () => {
  it("follows the time of day", () => {
    expect(greetingFor(5)).toBe("Good morning");
    expect(greetingFor(11)).toBe("Good morning");
    expect(greetingFor(12)).toBe("Good afternoon");
    expect(greetingFor(17)).toBe("Good evening");
    expect(greetingFor(22)).toBe("Good evening");
    expect(greetingFor(2)).toBe("Good evening");
  });
});

describe("pulseFirstName", () => {
  it("uses the first word of the display name, else the username", () => {
    expect(pulseFirstName("Calib Lawson", "calib_lawson")).toBe("Calib");
    expect(pulseFirstName(null, "calib_lawson")).toBe("calib_lawson");
    expect(pulseFirstName("  ", "scopedtm")).toBe("scopedtm");
  });
});

describe("rankRow", () => {
  const base = { rank: 3, gapToNext: 0.41, boardSize: 50, boardLabel: "the leaderboard", href: "/leaderboard" };

  it("says how far you moved, and is new", () => {
    const up = rankRow({ ...base, movement: { kind: "up", places: 2 } });
    expect(up.title).toBe("Moved up 2 places to No. 3");
    expect(up.detail).toBe("0.41 behind No. 2 · 50 ranked");
    expect(up.isNew).toBe(true);
    expect(rankRow({ ...base, movement: { kind: "up", places: 1 } }).title).toBe("Moved up 1 place to No. 3");
  });

  it("reports a drop and a first appearance", () => {
    expect(rankRow({ ...base, movement: { kind: "down", places: 1 } }).title).toBe("Slipped 1 place to No. 3");
    expect(rankRow({ ...base, movement: { kind: "new" } }).title).toBe("Entered the board at No. 3");
  });

  it("is a standing, not news, when nothing moved", () => {
    const row = rankRow({ ...base, movement: null });
    expect(row.title).toBe("No. 3 on the leaderboard");
    expect(row.isNew).toBe(false);
  });

  it("has nothing to chase at the top", () => {
    const row = rankRow({ ...base, rank: 1, gapToNext: null, movement: null });
    expect(row.detail).toBe("Nobody's ahead of you · 50 ranked");
  });
});

describe("ratingsRow", () => {
  it("is nothing when nobody rated", () => {
    expect(ratingsRow({ ratings: [], vehicleNames: new Map(), href: () => "/x" })).toBeNull();
  });

  it("counts new ratings on one car and averages them", () => {
    const row = ratingsRow({
      ratings: [
        { vehicleId: "a", stars: 5 },
        { vehicleId: "a", stars: 4 },
        { vehicleId: "a", stars: 4 },
        { vehicleId: "a", stars: 5 },
      ],
      vehicleNames: new Map([["a", "Mustang"]]),
      href: (id) => `/garage/${id}`,
    });
    expect(row?.title).toBe("4 new ratings on your Mustang");
    expect(row?.detail).toBe("Average 4.5 stars");
    expect(row?.href).toBe("/garage/a");
    expect(row?.isNew).toBe(true);
  });

  it("speaks for the garage when it's spread over several cars", () => {
    const row = ratingsRow({
      ratings: [
        { vehicleId: "a", stars: 5 },
        { vehicleId: "b", stars: 3 },
      ],
      vehicleNames: new Map([["a", "Mustang"], ["b", "Civic"]]),
      href: () => "/garage",
    });
    expect(row?.title).toBe("2 new ratings on your cars");
    expect(row?.detail).toBe("Average 4.0 stars");
  });

  it("uses the singular for one", () => {
    const row = ratingsRow({
      ratings: [{ vehicleId: "a", stars: 5 }],
      vehicleNames: new Map([["a", "Mustang"]]),
      href: () => "/g",
    });
    expect(row?.title).toBe("1 new rating on your Mustang");
  });
});

describe("crewRow", () => {
  it("is nothing without new members", () => {
    expect(crewRow({ crewId: "c", crewName: "Club", newMembers: 0 })).toBeNull();
  });
  it("names the crew and how many joined", () => {
    expect(crewRow({ crewId: "c", crewName: "Louisiana Car Club", newMembers: 2 })?.detail).toBe("2 new members joined");
    expect(crewRow({ crewId: "c", crewName: "Club", newMembers: 1 })?.detail).toBe("1 new member joined");
  });
});

describe("meetRow", () => {
  const now = new Date("2026-12-01T18:00:00Z");
  it("shows a meet you're going to this week, with the day", () => {
    const row = meetRow({
      meetupId: "m",
      title: "Cars and Coffee",
      startsAt: "2026-12-05T15:00:00Z",
      othersGoing: 12,
      timeZone: "America/Chicago",
      now,
    });
    expect(row?.title).toBe("Cars and Coffee");
    expect(row?.detail).toBe("Saturday, you're going with 12 others");
    expect(row?.isNew).toBe(false);
  });

  it("says Today and Tomorrow, and handles being the only one", () => {
    const today = meetRow({ meetupId: "m", title: "Cruise", startsAt: "2026-12-01T23:00:00Z", othersGoing: 0, timeZone: "America/Chicago", now });
    expect(today?.detail).toBe("Today, you're going");
    const tomorrow = meetRow({ meetupId: "m", title: "Cruise", startsAt: "2026-12-02T23:00:00Z", othersGoing: 1, timeZone: "America/Chicago", now });
    expect(tomorrow?.detail).toBe("Tomorrow, you're going with 1 other");
  });

  it("skips a meet more than a week out, or already over", () => {
    expect(meetRow({ meetupId: "m", title: "Far", startsAt: "2026-12-20T15:00:00Z", othersGoing: 1, timeZone: "America/Chicago", now })).toBeNull();
    expect(meetRow({ meetupId: "m", title: "Past", startsAt: "2026-11-30T15:00:00Z", othersGoing: 1, timeZone: "America/Chicago", now })).toBeNull();
  });
});

describe("buildRow", () => {
  it("is nothing with no planned parts", () => {
    expect(buildRow({ vehicleId: "a", plannedCount: 0, plannedCents: 0, remainingCents: null })).toBeNull();
  });
  it("shows the budget left when there is one", () => {
    const row = buildRow({ vehicleId: "a", plannedCount: 3, plannedCents: 90000, remainingCents: 124000 });
    expect(row?.title).toBe("3 parts still planned");
    expect(row?.detail).toBe("$1,240 left in your budget");
  });
  it("says when you're over budget, and falls back to what's planned", () => {
    expect(buildRow({ vehicleId: "a", plannedCount: 1, plannedCents: 50000, remainingCents: -20000 })?.detail).toBe("$200 over budget");
    expect(buildRow({ vehicleId: "a", plannedCount: 1, plannedCents: 50000, remainingCents: null })?.detail).toBe("$500 planned");
  });
});

describe("hasNews", () => {
  const row = (isNew: boolean): PulseRow => ({ key: "k", icon: "trophy", title: "t", detail: "d", href: "/", isNew });
  it("is true when any row is new", () => {
    expect(hasNews([row(false), row(true)])).toBe(true);
    expect(hasNews([row(false)])).toBe(false);
    expect(hasNews([])).toBe(false);
  });
});
