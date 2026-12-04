import { describe, expect, it } from "vitest";
import { isShareBonusLive, isShareBonusPushDue, normalizeShareLink, SHARE_BONUS, shareBonusReminder } from "@/lib/promo/share-bonus";

describe("share bonus window", () => {
  it("runs from start to end, inclusive", () => {
    expect(isShareBonusLive(new Date(Date.parse(SHARE_BONUS.startsAt) - 1))).toBe(false);
    expect(isShareBonusLive(new Date(SHARE_BONUS.startsAt))).toBe(true);
    expect(isShareBonusLive(new Date(SHARE_BONUS.endsAt))).toBe(true);
    expect(isShareBonusLive(new Date(Date.parse(SHARE_BONUS.endsAt) + 1))).toBe(false);
  });

  it("stops pushing in its last day", () => {
    expect(isShareBonusPushDue(new Date("2026-12-03T18:00:00Z"))).toBe(true);
    expect(isShareBonusPushDue(new Date("2026-12-10T12:00:00Z"))).toBe(false);
  });
});

describe("normalizeShareLink", () => {
  it("treats blank as no link", () => {
    expect(normalizeShareLink("   ")).toEqual({ link: null });
  });

  it("adds https to a bare link", () => {
    expect(normalizeShareLink("tiktok.com/@me/video/1")).toEqual({ link: "https://tiktok.com/@me/video/1" });
  });

  it("keeps a full link", () => {
    expect(normalizeShareLink("https://www.instagram.com/p/abc/")).toEqual({ link: "https://www.instagram.com/p/abc/" });
  });

  it("rejects things that aren't links", () => {
    expect(normalizeShareLink("my tiktok")).toHaveProperty("error");
    expect(normalizeShareLink("javascript:alert(1)")).toHaveProperty("error");
  });
});

describe("shareBonusReminder", () => {
  it("asks for proof while it runs and none is waiting", () => {
    expect(shareBonusReminder({ live: true, paid: false, latestStatus: null })).toBe("open");
    expect(shareBonusReminder({ live: true, paid: false, latestStatus: "rejected" })).toBe("open");
  });

  it("says it's being checked while one waits, even after the offer ends", () => {
    expect(shareBonusReminder({ live: false, paid: false, latestStatus: "pending" })).toBe("pending");
  });

  it("goes away once paid or once the offer ends", () => {
    expect(shareBonusReminder({ live: true, paid: true, latestStatus: "approved" })).toBeNull();
    expect(shareBonusReminder({ live: false, paid: false, latestStatus: null })).toBeNull();
  });
});
