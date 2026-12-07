import { describe, expect, it } from "vitest";
import { addFrame, cleanPerfSample, deviceLabel, emptyFrameStats, screenKind } from "./samples";

describe("addFrame", () => {
  it("counts smooth, janky and severe frames", () => {
    const s = emptyFrameStats();
    [16, 17, 30, 60, 16].forEach((ms, i) => addFrame(s, ms, i));
    expect(s).toEqual({ frames: 5, jank: 2, severe: 1, worst: 60, ms: 139, sessions: 1, startJank: 1 });
  });

  it("ignores gaps that aren't frames", () => {
    const s = emptyFrameStats();
    addFrame(s, 0);
    addFrame(s, 5000);
    addFrame(s, Number.NaN);
    expect(s.frames).toBe(0);
  });
});

describe("screenKind", () => {
  it("keeps only the kind of screen", () => {
    expect(screenKind("/garage/199adb81-57cd?from=x")).toBe("garage");
    expect(screenKind("/u/calib_lawson")).toBe("u");
    expect(screenKind("/")).toBe("home");
    expect(screenKind("/%20weird")).toBe("other");
  });
});

describe("cleanPerfSample", () => {
  it("keeps known fields and drops the rest", () => {
    const out = cleanPerfSample({
      scroll: { feed: { frames: 100, jank: 7, severe: 2, worst: 80.4, ms: 1700, sessions: 4, startJank: 3 }, bogus: { frames: 1 } },
      taps: [{ to: "garage", ms: 420.2 }, { to: 5, ms: 1 }],
      stallMs: 300,
      stallEarlyMs: 250,
      hitches: [{ kind: "feed", ms: 806, at: 3.2, frame: 0 }, { kind: "nope", ms: 1, at: 1 }, { kind: "stall", ms: 400, at: 2 }],
      bootMs: 1800,
      device: "iPhone; iOS 18.1<script>",
      extra: "nope",
    });
    expect(out).toEqual({
      scroll: { feed: { frames: 100, jank: 7, severe: 2, worst: 80, ms: 1700, sessions: 4, startJank: 3 } },
      taps: [{ to: "garage", ms: 420 }],
      stallMs: 300,
      stallEarlyMs: 250,
      hitches: [{ kind: "feed", ms: 806, at: 3, frame: 0 }, { kind: "stall", ms: 400, at: 2 }],
      bootMs: 1800,
      device: "iPhone; iOS 18.1script",
    });
  });

  it("rejects out-of-range numbers and empty samples", () => {
    expect(cleanPerfSample({ scroll: { feed: { frames: -1, jank: 0, severe: 0, worst: 0, ms: 0 } } })).toBeNull();
    expect(cleanPerfSample({})).toBeNull();
    expect(cleanPerfSample(null)).toBeNull();
  });

  it("never lets jank exceed frames", () => {
    const out = cleanPerfSample({ scroll: { tabs: { frames: 3, jank: 9, severe: 9, worst: 70, ms: 90 } } });
    expect(out?.scroll.tabs).toEqual({ frames: 3, jank: 3, severe: 3, worst: 70, ms: 90, sessions: 0, startJank: 0 });
  });
});

describe("deviceLabel", () => {
  it("keeps only the phone type and OS version", () => {
    expect(deviceLabel("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15")).toBe("iPhone; iOS 18.1");
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36")).toBe("Android 14; Pixel 8");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0)")).toBe("other");
  });
});

describe("cleanPerfSample, per screen", () => {
  const stats = { frames: 120, jank: 9, severe: 2, worst: 80, ms: 2000, sessions: 3, startJank: 1 };

  it("keeps frames, stalls and hitches split by screen", () => {
    const clean = cleanPerfSample({
      scroll: { tabs: stats },
      byScreen: { garage: stats, leaderboard: { ...stats, jank: 1 } },
      stallByScreen: { garage: 340.6, feed: 0 },
      hitches: [{ kind: "tabs", ms: 90, at: 3, frame: 0, screen: "garage" }],
      taps: [],
      stallMs: 341,
      device: "iPhone; iOS 18.1",
    });
    expect(clean?.byScreen).toEqual({ garage: stats, leaderboard: { ...stats, jank: 1, severe: 1 } });
    expect(clean?.stallByScreen).toEqual({ garage: 341 });
    expect(clean?.hitches?.[0].screen).toBe("garage");
  });

  it("drops screen names that aren't screen names, and bad stats", () => {
    const clean = cleanPerfSample({
      scroll: { page: stats },
      byScreen: { "Garage/abc": stats, "../x": stats, ok: { frames: "lots" } },
      stallByScreen: { "<script>": 50 },
      hitches: [{ kind: "page", ms: 60, at: 1, screen: "u/123" }],
      taps: [],
      stallMs: 0,
      device: "",
    });
    expect(clean?.byScreen).toBeUndefined();
    expect(clean?.stallByScreen).toBeUndefined();
    expect(clean?.hitches?.[0].screen).toBeUndefined();
  });
});
