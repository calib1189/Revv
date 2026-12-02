import { describe, expect, it } from "vitest";
import { normalizeSourceUrl, validateMeetup } from "./meetup";

describe("validateMeetup", () => {
  const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  it("accepts valid fields", () => {
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: "Main St", startsAt: future }),
    ).toBeNull();
  });

  it("rejects an empty title", () => {
    expect(
      validateMeetup({ title: "  ", locationName: "Main St", startsAt: future }),
    ).toBe("Give it a title.");
  });

  it("rejects an empty location", () => {
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: " ", startsAt: future }),
    ).toBe("Add a location.");
  });

  it("rejects a missing start time", () => {
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: "Main St", startsAt: "" }),
    ).toBe("Pick a date and time.");
  });

  it("rejects an invalid date string", () => {
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: "Main St", startsAt: "not-a-date" }),
    ).toBe("That date and time isn't valid.");
  });

  it("rejects a time well in the past", () => {
    const past = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: "Main St", startsAt: past }),
    ).toBe("Pick a time that hasn't already passed.");
  });

  it("allows a start time a few minutes in the past (clock skew grace)", () => {
    const justPast = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(
      validateMeetup({ title: "Cars & Coffee", locationName: "Main St", startsAt: justPast }),
    ).toBeNull();
  });
});

describe("normalizeSourceUrl", () => {
  it("accepts an https link as is", () => {
    expect(normalizeSourceUrl("https://www.instagram.com/p/abc123/")).toBe("https://www.instagram.com/p/abc123/");
  });

  it("adds https to a link pasted without it", () => {
    expect(normalizeSourceUrl("  instagram.com/p/abc123  ")).toBe("https://instagram.com/p/abc123");
  });

  it("upgrades http to https", () => {
    expect(normalizeSourceUrl("http://facebook.com/events/1")).toBe("https://facebook.com/events/1");
  });

  it("rejects text that isn't a link", () => {
    expect(normalizeSourceUrl("saw it on IG")).toBeNull();
    expect(normalizeSourceUrl("")).toBeNull();
    expect(normalizeSourceUrl("javascript:alert(1)")).toBeNull();
  });

  it("rejects a link that's too long", () => {
    expect(normalizeSourceUrl(`https://example.com/${"a".repeat(500)}`)).toBeNull();
  });
});
