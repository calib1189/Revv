import { describe, expect, it } from "vitest";
import { DAILY_POINTS } from "@/lib/points/values";
import { boostedPushCopy, coinsDollarValue, coinsPrizeLabel, isBoostedDay, placementPoints, prizeShort, parseWinnerPoints, winnerPoints, winnerTakes } from "@/lib/daily/prize";

const usual = DAILY_POINTS.place[1];

describe("winner points", () => {
  it("pays the usual amount unless the day sets its own", () => {
    expect(winnerPoints({ winner_points: null })).toBe(usual);
    expect(winnerPoints({})).toBe(usual);
    expect(winnerPoints({ winner_points: 250 })).toBe(250);
  });

  it("calls a day boosted only when it pays more than usual", () => {
    expect(isBoostedDay({ winner_points: 250 })).toBe(true);
    expect(isBoostedDay({ winner_points: null })).toBe(false);
    expect(isBoostedDay({ winner_points: usual - 1 })).toBe(false);
  });

  it("says what the winner takes", () => {
    expect(winnerTakes({ winner_points: 250 })).toBe("250 Coins");
    expect(winnerTakes({ winner_points: 1500, prize: "a $50 gift card" })).toBe("a $50 gift card plus 1,500 Coins");
  });

  it("reads the admin's field", () => {
    expect(parseWinnerPoints("")).toEqual({ value: null });
    expect(parseWinnerPoints(" 250 ")).toEqual({ value: 250 });
    expect(parseWinnerPoints("1,000")).toEqual({ value: 1000 });
    expect(parseWinnerPoints(String(usual))).toEqual({ value: null });
    expect(parseWinnerPoints("0")).toHaveProperty("error");
    expect(parseWinnerPoints("12.5")).toHaveProperty("error");
    expect(parseWinnerPoints("-5")).toHaveProperty("error");
    expect(parseWinnerPoints("10001")).toHaveProperty("error");
  });

  it("leads the day's pushes with the points, only on a boosted day", () => {
    const day = { title: "Cleanest Engine Bay", winner_points: 250 };
    expect(boostedPushCopy("live", day)).toEqual({
      title: "250 Coins up for grabs today",
      body: "Today's Sorza Daily is Cleanest Engine Bay. Enter your ride now, get the votes, and take 250 Coins.",
    });
    expect(boostedPushCopy("reminder", day)?.title).toBe("Last call for 250 Coins");
    expect(boostedPushCopy("reminder", day, 12)?.title).toBe("Last call for 250 Coins");
    expect(boostedPushCopy("reminder", day, 3)).toEqual({
      title: "Only 3 cars have entered for 250 Coins",
      body: "Cleanest Engine Bay closes at midnight and the winner takes 250 Coins. Your odds are good. Enter your ride now.",
    });
    expect(boostedPushCopy("reminder", day, 1)?.title).toBe("Only 1 car has entered for 250 Coins");
    expect(boostedPushCopy("reminder", day, 0)?.title).toBe("Nobody has entered for 250 Coins yet");
    const stretched = { ...day, ends_at: "2026-12-15T06:00:00Z" };
    const sat = new Date("2026-12-13T01:00:00Z");
    expect(boostedPushCopy("reminder", stretched, 3, sat)?.body).toBe(
      "Cleanest Engine Bay closes Monday at midnight and the winner takes 250 Coins. Your odds are good. Enter your ride now.",
    );
    expect(boostedPushCopy("reminder", stretched, 20, sat)?.body).toContain("closes Monday night");
    expect(boostedPushCopy("results", { ...day, sponsor_name: "Lone Star Detailing", prize: "a free detail" })?.body).toBe(
      "Yesterday's winner is crowned. Today it's Cleanest Engine Bay, presented by Lone Star Detailing, and the winner takes a free detail plus 250 Coins. Enter now.",
    );
    expect(boostedPushCopy("live", { title: "Any", winner_points: null })).toBeNull();
  });

  it("prices a big Coins prize in dollars at the store's pack price, never as cash", () => {
    expect(coinsDollarValue(5000)).toBe(50);
    expect(coinsDollarValue(100)).toBe(1);
    expect(coinsPrizeLabel({ winner_points: 5000 })).toBe("$50 in SORZA Coins");
    expect(coinsPrizeLabel({ winner_points: 250 })).toBeNull();
    expect(coinsPrizeLabel({ winner_points: 5000, prize: "a free detail" })).toBeNull();
    expect(prizeShort({ winner_points: 5000 })).toBe("$50");
    expect(prizeShort({ winner_points: 250 })).toBe("250 Coins");
    expect(winnerTakes({ winner_points: 5000 })).toBe("$50 in SORZA Coins");
    const day = { title: "Vote For My Car", winner_points: 5000 };
    expect(boostedPushCopy("live", day)).toEqual({
      title: "$50 up for grabs today",
      body: "Today's Sorza Daily is Vote For My Car. Enter your ride now, get the votes, and take $50 in SORZA Coins.",
    });
    expect(boostedPushCopy("reminder", day)?.title).toBe("Last call for $50");
  });
});

describe("placement points", () => {
  it("pays a lone winner the whole first-place prize", () => {
    expect(placementPoints(1, 1, 5000)).toBe(5000);
  });

  it("splits first place evenly between tied winners", () => {
    expect(placementPoints(1, 2, 5000)).toBe(2500);
    expect(placementPoints(1, 3, 5000)).toBe(1666);
  });

  it("never pays a tied winner less than 1 Coin", () => {
    expect(placementPoints(1, 9, 5)).toBe(1);
  });

  it("pays other places their usual amount, ties or not", () => {
    expect(placementPoints(3, 5, 5000)).toBe(DAILY_POINTS.place[3]);
    expect(placementPoints(2, 1, 5000)).toBe(DAILY_POINTS.place[2]);
  });
});
