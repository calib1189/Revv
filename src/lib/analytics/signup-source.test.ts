import { describe, expect, it } from "vitest";
import { firstTouchSource } from "./signup-source";

const base = { search: "", pathname: "/", referrer: "", ownHost: "sorza.net", shell: "web" as const };

describe("firstTouchSource", () => {
  it("prefers an explicit src or utm_source tag", () => {
    expect(firstTouchSource({ ...base, search: "?src=Flow-Ad&ref=bob", referrer: "https://www.tiktok.com/" })).toBe("flow-ad");
    expect(firstTouchSource({ ...base, search: "?utm_source=tiktok" })).toBe("tiktok");
  });
  it("ignores a malformed tag", () => {
    expect(firstTouchSource({ ...base, search: "?src=<script>" })).toBe("direct");
  });
  it("credits invites, then the rate page", () => {
    expect(firstTouchSource({ ...base, search: "?ref=calib_lawson", pathname: "/rate" })).toBe("invite");
    expect(firstTouchSource({ ...base, pathname: "/rate" })).toBe("rate");
  });
  it("names known referrers", () => {
    expect(firstTouchSource({ ...base, referrer: "https://www.tiktok.com/@sorza" })).toBe("tiktok");
    expect(firstTouchSource({ ...base, referrer: "https://l.instagram.com/" })).toBe("instagram");
    expect(firstTouchSource({ ...base, referrer: "https://www.google.co.uk/" })).toBe("google");
    expect(firstTouchSource({ ...base, referrer: "https://forum.example.com/t/1" })).toBe("site:forum.example.com");
  });
  it("records nothing for a navigation inside the site", () => {
    expect(firstTouchSource({ ...base, referrer: "https://sorza.net/feed" })).toBeNull();
  });
  it("tells the store apps from a direct browser visit", () => {
    expect(firstTouchSource(base)).toBe("direct");
    expect(firstTouchSource({ ...base, shell: "ios" })).toBe("app-ios");
  });
});
