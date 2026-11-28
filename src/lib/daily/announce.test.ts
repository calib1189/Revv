import { describe, expect, it } from "vitest";
import { announceCopy, isAnnounceHour, isCustomChallenge } from "./announce";

const base = { title: "Best Build On Sorza", created_by: null, prize: null, winner_points: null, sponsor_name: null };

describe("isCustomChallenge", () => {
  it("is a challenge an admin made or put a prize, points or sponsor on", () => {
    expect(isCustomChallenge(base)).toBe(false);
    expect(isCustomChallenge({ ...base, created_by: "admin" })).toBe(true);
    expect(isCustomChallenge({ ...base, winner_points: 200 })).toBe(true);
    expect(isCustomChallenge({ ...base, prize: "a $50 gift card" })).toBe(true);
    expect(isCustomChallenge({ ...base, sponsor_name: "Shop" })).toBe(true);
  });
});

describe("announceCopy", () => {
  it("leads with the points when there's no prize", () => {
    const copy = announceCopy({ ...base, created_by: "admin", winner_points: 200 });
    expect(copy.title).toBe("200 points to whoever wins today");
    expect(copy.body).toContain("Best Build On Sorza");
    expect(copy.body).toContain("200 points");
    expect(copy.body).toContain("midnight");
  });

  it("leads with the prize when there is one, and names the sponsor", () => {
    const copy = announceCopy({ ...base, prize: "a $50 gift card", winner_points: 500, sponsor_name: "Acme Wheels" });
    expect(copy.title).toBe("Win a $50 gift card today");
    expect(copy.body).toContain("presented by Acme Wheels");
    expect(copy.body).toContain("a $50 gift card plus 500 points");
  });

  it("uses the usual points on a custom day that didn't change them", () => {
    expect(announceCopy({ ...base, created_by: "admin" }).title).toBe("25 points to whoever wins today");
  });
});

describe("isAnnounceHour", () => {
  const prefs = { quietHours: false, quietStart: 22, quietEnd: 8 };
  it("sends between 9am and 8pm their time, outside quiet hours", () => {
    expect(isAnnounceHour(8, prefs)).toBe(false);
    expect(isAnnounceHour(9, prefs)).toBe(true);
    expect(isAnnounceHour(20, prefs)).toBe(true);
    expect(isAnnounceHour(21, prefs)).toBe(false);
    expect(isAnnounceHour(10, { quietHours: true, quietStart: 9, quietEnd: 12 })).toBe(false);
  });
});
