import { describe, expect, it } from "vitest";
import { CHALLENGE_POOL } from "./challenge-pool";
import { RECENT_DAYS, isChallengeIcon, pickChallenge } from "./rotation";
import { addDays } from "./day";

describe("CHALLENGE_POOL", () => {
  it("is big, with unique titles and valid fields", () => {
    expect(CHALLENGE_POOL.length).toBeGreaterThanOrEqual(120);
    expect(new Set(CHALLENGE_POOL.map((t) => t.title)).size).toBe(CHALLENGE_POOL.length);
    for (const t of CHALLENGE_POOL) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.title.length).toBeLessThanOrEqual(60);
      expect(t.description.length).toBeLessThanOrEqual(280);
      expect(isChallengeIcon(t.icon)).toBe(true);
    }
  });
});

describe("pickChallenge", () => {
  it("gives the same pick for the same date", () => {
    expect(pickChallenge("2026-12-05")).toEqual(pickChallenge("2026-12-05"));
  });

  it("doesn't run the same challenge on the same weekday week after week", () => {
    const titles = [0, 7, 14, 21].map((d) => pickChallenge(addDays("2026-12-01", d)).title);
    expect(new Set(titles).size).toBe(4);
  });

  it("skips anything used lately", () => {
    const first = pickChallenge("2026-12-05").title;
    expect(pickChallenge("2026-12-05", [first]).title).not.toBe(first);
  });

  it("never repeats a title inside the recent window across a whole year", () => {
    const history: string[] = [];
    for (let d = 0; d < 365; d += 1) {
      const recent = history.slice(-RECENT_DAYS);
      const title = pickChallenge(addDays("2026-12-01", d), recent).title;
      expect(recent).not.toContain(title);
      history.push(title);
    }
  });

  it("still returns something if every title was used lately", () => {
    const all = CHALLENGE_POOL.map((t) => t.title);
    expect(pickChallenge("2026-12-05", all)).toBeDefined();
  });
});
