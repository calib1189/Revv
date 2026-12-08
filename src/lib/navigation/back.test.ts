import { describe, expect, it } from "vitest";
import { parentPathFor } from "./back";

describe("parentPathFor", () => {
  it("sends a car's sub-pages back to the car, and a car to the garage", () => {
    expect(parentPathFor("/garage/abc/edit")).toBe("/garage/abc");
    expect(parentPathFor("/garage/abc/builds/b1/review")).toBe("/garage/abc");
    expect(parentPathFor("/garage/abc")).toBe("/garage");
    expect(parentPathFor("/garage/customize")).toBe("/garage");
  });

  it("keeps settings pages under Settings", () => {
    expect(parentPathFor("/settings/profile")).toBe("/settings");
    expect(parentPathFor("/settings")).toBe("/feed");
  });

  it("puts crew pages under the crew", () => {
    expect(parentPathFor("/crews/c1/edit")).toBe("/crews/c1");
    expect(parentPathFor("/crews/c1")).toBe("/crews");
  });

  it("puts a profile's reel and connections under the profile", () => {
    expect(parentPathFor("/u/sam/reel/p1")).toBe("/u/sam");
    expect(parentPathFor("/u/sam")).toBe("/friends");
  });

  it("falls back to the feed", () => {
    expect(parentPathFor("/p/123")).toBe("/feed");
    expect(parentPathFor("/")).toBe("/feed");
    expect(parentPathFor("/store")).toBe("/feed");
  });

  it("knows the daily and battle sections", () => {
    expect(parentPathFor("/daily/results/2026-12-07")).toBe("/daily");
    expect(parentPathFor("/battle/b1")).toBe("/battle");
    expect(parentPathFor("/battle")).toBe("/leaderboard");
  });
});
