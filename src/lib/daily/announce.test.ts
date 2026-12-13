import { describe, expect, it } from "vitest";
import { announceCopy, isAnnounceHour, isCustomChallenge, isMiddayPrizeHour, isPrizeDay, middayPrizeCopy } from "./announce";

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
    expect(copy.title).toBe("200 Coins to whoever wins today");
    expect(copy.body).toContain("Best Build On Sorza");
    expect(copy.body).toContain("200 Coins");
    expect(copy.body).toContain("midnight");
  });

  it("leads with the prize when there is one, and names the sponsor", () => {
    const copy = announceCopy({ ...base, prize: "a $50 gift card", winner_points: 500, sponsor_name: "Acme Wheels" });
    expect(copy.title).toBe("Win a $50 gift card today");
    expect(copy.body).toContain("presented by Acme Wheels");
    expect(copy.body).toContain("a $50 gift card plus 500 Coins");
  });

  it("uses the usual points on a custom day that didn't change them", () => {
    expect(announceCopy({ ...base, created_by: "admin" }).title).toBe("40 Coins to whoever wins today");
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

describe("midday prize push", () => {
  const quiet = { quietHours: true, quietStart: 22, quietEnd: 8 };
  it("goes only from 12 to 1pm, outside quiet hours", () => {
    expect(isMiddayPrizeHour(12, quiet)).toBe(true);
    expect(isMiddayPrizeHour(11, quiet)).toBe(false);
    expect(isMiddayPrizeHour(13, quiet)).toBe(false);
    expect(isMiddayPrizeHour(12, { quietHours: true, quietStart: 11, quietEnd: 14 })).toBe(false);
  });

  it("only on a prize day", () => {
    expect(isPrizeDay(base)).toBe(false);
    expect(isPrizeDay({ ...base, created_by: "admin" })).toBe(false);
    expect(isPrizeDay({ ...base, winner_points: 5000 })).toBe(true);
    expect(isPrizeDay({ ...base, prize: "a free detail" })).toBe(true);
  });

  it("tells people who haven't entered not to miss it, and entrants to get votes", () => {
    const day = { ...base, title: "Vote For My Car", winner_points: 5000 };
    expect(middayPrizeCopy(day, false)).toEqual({
      title: "Don't miss your chance to win $50",
      body: '"Vote For My Car" ends at midnight. Enter your car, get the most votes, and take $50 in SORZA Coins.',
    });
    expect(middayPrizeCopy(day, true)).toEqual({
      title: "You're in the running for $50",
      body: "Most votes at midnight takes $50 in SORZA Coins. Send your vote link to friends and group chats now.",
    });
  });

  it("names the closing day while a stretched challenge has days to go", () => {
    const day = { ...base, title: "Vote For My Car", winner_points: 5000, ends_at: "2026-12-15T06:00:00Z" };
    const sat = new Date("2026-12-13T01:00:00Z");
    expect(middayPrizeCopy(day, false, sat).body).toBe(
      '"Vote For My Car" ends Monday at midnight. Enter your car, get the most votes, and take $50 in SORZA Coins.',
    );
    expect(middayPrizeCopy(day, true, sat).body).toContain("Most votes Monday at midnight takes");
    expect(announceCopy(day, sat).body).toContain("It's over Monday at midnight, so get in now.");
    expect(announceCopy(day, new Date("2026-12-14T18:00:00Z")).body).toContain("It's over at midnight, so get in now.");
    expect(announceCopy({ ...day, challenge_date: "2026-12-12" }, sat).body).toContain("just dropped");
    expect(announceCopy({ ...day, challenge_date: "2026-12-12" }, new Date("2026-12-13T16:00:00Z")).body).toContain(
      '"Vote For My Car" is still running on Sorza Daily.',
    );
  });
});
