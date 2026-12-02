import { describe, expect, it } from "vitest";
import {
  isMeetupRepeat,
  isValidTimeZone,
  nextOccurrence,
  repeatLabel,
} from "@/lib/meetups/recurrence";

const CHICAGO = "America/Chicago";
const HOUR = 60 * 60 * 1000;
const at = (iso: string) => Date.parse(iso);

// Calendar used below: Sat 2026-10-31 (CDT, UTC-5), Sat 2026-11-07 (CST,
// UTC-6, DST ended Sun 2026-11-01), Tue 2026-12-01.

describe("nextOccurrence", () => {
  it("returns the start itself while it hasn't happened yet", () => {
    const start = "2026-11-07T15:00:00.000Z";
    expect(nextOccurrence(start, "weekly", CHICAGO, at("2026-11-01T00:00:00Z"))).toBe(start);
  });

  it("keeps the current one for the grace window after it starts", () => {
    const start = "2026-11-07T15:00:00.000Z";
    expect(nextOccurrence(start, "weekly", CHICAGO, at(start) + 2 * HOUR)).toBe(start);
  });

  it("moves a weekly meet to the next week once it's over", () => {
    expect(nextOccurrence("2026-11-07T15:00:00.000Z", "weekly", CHICAGO, at("2026-11-07T19:00:00Z"))).toBe(
      "2026-11-14T15:00:00.000Z",
    );
  });

  it("skips as many weeks as have gone by", () => {
    expect(nextOccurrence("2026-11-07T15:00:00.000Z", "weekly", CHICAGO, at("2026-11-20T00:00:00Z"))).toBe(
      "2026-11-21T15:00:00.000Z",
    );
  });

  it("keeps the local time across a daylight saving change", () => {
    // 9am CDT on Oct 31 is 9am CST a week later: 14:00Z, then 15:00Z.
    expect(nextOccurrence("2026-10-31T14:00:00.000Z", "weekly", CHICAGO, at("2026-11-02T00:00:00Z"))).toBe(
      "2026-11-07T15:00:00.000Z",
    );
  });

  it("repeats every other week", () => {
    expect(nextOccurrence("2026-11-07T15:00:00.000Z", "biweekly", CHICAGO, at("2026-11-08T00:00:00Z"))).toBe(
      "2026-11-21T15:00:00.000Z",
    );
  });

  it("repeats on the same numbered weekday each month", () => {
    // First Saturday of November, then first Saturday of December.
    expect(nextOccurrence("2026-11-07T15:00:00.000Z", "monthly", CHICAGO, at("2026-11-08T00:00:00Z"))).toBe(
      "2026-12-05T15:00:00.000Z",
    );
  });

  it("treats a fifth weekday as the last one of each month", () => {
    // Oct 31 is the fifth (last) Saturday; November's last is the 28th.
    expect(nextOccurrence("2026-10-31T14:00:00.000Z", "monthly", CHICAGO, at("2026-11-01T00:00:00Z"))).toBe(
      "2026-11-28T15:00:00.000Z",
    );
  });

  it("crosses into the next year", () => {
    // Third Saturday of December 2026 is the 19th; of January 2027, the 16th.
    expect(nextOccurrence("2026-12-19T15:00:00.000Z", "monthly", CHICAGO, at("2026-12-20T00:00:00Z"))).toBe(
      "2027-01-16T15:00:00.000Z",
    );
  });

  it("leaves a one-off meet alone", () => {
    const start = "2026-11-07T15:00:00.000Z";
    expect(nextOccurrence(start, null, CHICAGO, at("2026-12-01T00:00:00Z"))).toBe(start);
  });
});

describe("repeatLabel", () => {
  it("names the weekday in the meet's own time zone", () => {
    // 03:00Z Sunday is still Saturday evening in Chicago.
    expect(repeatLabel("2026-11-08T03:00:00.000Z", "weekly", CHICAGO)).toBe("Every Saturday");
  });

  it("describes each kind of repeat", () => {
    expect(repeatLabel("2026-11-07T15:00:00.000Z", "biweekly", CHICAGO)).toBe("Every other Saturday");
    expect(repeatLabel("2026-11-07T15:00:00.000Z", "monthly", CHICAGO)).toBe("First Saturday of every month");
    expect(repeatLabel("2026-10-31T14:00:00.000Z", "monthly", CHICAGO)).toBe("Last Saturday of every month");
  });
});

describe("guards", () => {
  it("recognizes repeat values", () => {
    expect(isMeetupRepeat("weekly")).toBe(true);
    expect(isMeetupRepeat("daily")).toBe(false);
  });

  it("recognizes real time zones", () => {
    expect(isValidTimeZone(CHICAGO)).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
});
