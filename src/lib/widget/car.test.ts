import { describe, expect, it } from "vitest";
import { buildWidgetCar, formatMovement, orderWidgetVehicles, widgetPhotoUrl } from "@/lib/widget/car";

const SITE = "https://sorza.net";
const base = {
  vehicleId: "v1",
  nickname: null,
  year: 2004,
  make: "Nissan",
  model: "350Z",
  username: "greenbean",
  photoUrl: null,
  score: null,
  rank: null,
  movement: undefined,
};

describe("buildWidgetCar", () => {
  it("formats a rated car", () => {
    const car = buildWidgetCar({ ...base, score: 89.85, rank: 12, movement: { kind: "up", places: 3 } }, SITE);
    expect(car.title).toBe("Nissan 350Z");
    expect(car.subtitle).toBe("2004 Nissan 350Z");
    expect(car.score).toBe("89.85");
    expect(car.tier).not.toBeNull();
    expect(car.tierColor).toMatch(/^#[0-9a-f]{6}$/);
    expect(car.rank).toBe(12);
    expect(car.movement).toBe("▲3");
    expect(car.nextTier).toMatch(/^\d+\.\d{2} to /);
    expect(car.url).toBe("https://sorza.net/garage/v1");
  });

  it("carries tier progress and the five categories", () => {
    const car = buildWidgetCar(
      {
        ...base,
        score: 89.85,
        subscores: { appearance: 91.4, performance: 80, wheelsFitment: 88.6, interior: 70, modifications: 85 },
      },
      SITE,
    );
    expect(car.progress).toBeGreaterThanOrEqual(0);
    expect(car.progress).toBeLessThanOrEqual(1);
    expect(car.fill).toBe(0.899);
    expect(car.subscores.map((s) => s.label)).toEqual(["Appearance", "Performance", "Fitment", "Interior", "Modifications"]);
    expect(car.subscores[0].value).toBe(91);
    expect(buildWidgetCar({ ...base, subscores: car.subscores as never }, SITE).subscores).toEqual([]);
  });

  it("prefers the nickname", () => {
    expect(buildWidgetCar({ ...base, nickname: "  Green Bean " }, SITE).title).toBe("Green Bean");
  });

  it("shows no score, tier, rank or movement before a rating", () => {
    const car = buildWidgetCar({ ...base, rank: 4, movement: { kind: "new" } }, SITE);
    expect(car.score).toBeNull();
    expect(car.tier).toBeNull();
    expect(car.rank).toBeNull();
    expect(car.movement).toBeNull();
    expect(car.nextTier).toBeNull();
  });

  it("has no next tier at the top", () => {
    expect(buildWidgetCar({ ...base, score: 100 }, SITE).nextTier).toBeNull();
  });

  it("resizes the photo through the site", () => {
    const car = buildWidgetCar({ ...base, photoUrl: "https://x.supabase.co/a b.jpg" }, SITE);
    expect(car.photoUrl).toBe(widgetPhotoUrl(SITE, "https://x.supabase.co/a b.jpg"));
    expect(car.photoUrl).toContain("url=https%3A%2F%2Fx.supabase.co%2Fa%20b.jpg");
  });
});

describe("formatMovement", () => {
  it("formats each kind", () => {
    expect(formatMovement(undefined)).toBeNull();
    expect(formatMovement({ kind: "new" })).toBe("NEW");
    expect(formatMovement({ kind: "down", places: 2 })).toBe("▼2");
    expect(formatMovement({ kind: "up", places: 0 })).toBeNull();
  });
});

describe("orderWidgetVehicles", () => {
  it("puts rated cars best first, then unrated oldest first", () => {
    expect(
      orderWidgetVehicles([
        { id: "newest-unrated", score: null },
        { id: "mid", score: 81.2 },
        { id: "oldest-unrated", score: null },
        { id: "best", score: 92.05 },
      ]),
    ).toEqual(["best", "mid", "oldest-unrated", "newest-unrated"]);
  });

  it("is empty with no cars", () => {
    expect(orderWidgetVehicles([])).toEqual([]);
  });
});
