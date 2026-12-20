import { describe, expect, it } from "vitest";
import { TAB_HREFS, pagerStartIndex } from "./tab-order";

describe("pagerStartIndex", () => {
  it("starts on the tab the URL names, not the route the page was opened as", () => {
    // Opened as /feed, swiped to Garage, opened a car, came back.
    expect(pagerStartIndex(TAB_HREFS, "/garage", "/feed")).toBe(TAB_HREFS.indexOf("/garage"));
    expect(pagerStartIndex(TAB_HREFS, "/feed", "/garage")).toBe(TAB_HREFS.indexOf("/feed"));
  });

  it("uses the route's tab when the URL isn't a tab", () => {
    expect(pagerStartIndex(TAB_HREFS, "/", "/leaderboard")).toBe(TAB_HREFS.indexOf("/leaderboard"));
    expect(pagerStartIndex(TAB_HREFS, "/p/1", "/discover")).toBe(TAB_HREFS.indexOf("/discover"));
  });

  it("falls back to the first tab when neither is a tab", () => {
    expect(pagerStartIndex(TAB_HREFS, "/x", "/y")).toBe(0);
  });
});
