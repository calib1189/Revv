import { describe, expect, it } from "vitest";
import { streakEndingBody } from "./push-copy";

describe("streakEndingBody", () => {
  it("says how long the streak is and that opening the app keeps it", () => {
    expect(streakEndingBody(12)).toBe(
      "Your 12-day streak ends at midnight. Open SORZA to keep it and get today's garage.",
    );
  });
});
