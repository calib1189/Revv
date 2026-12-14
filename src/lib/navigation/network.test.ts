import { describe, expect, it } from "vitest";
import { estimateKbps, estimateRttMs, isSlowNetwork, type TransferSample } from "@/lib/navigation/network";

/** A download that went out at `at`, took `rtt` ms to start arriving and
 * `ms` more to finish, `kb` kilobytes. */
const dl = (at: number, rtt: number, ms: number, kb: number): TransferSample => ({
  requestStart: at,
  responseStart: at + rtt,
  responseEnd: at + rtt + ms,
  bytes: kb * 1000,
});

describe("estimateRttMs", () => {
  it("is the typical time to first byte, once there are a few downloads", () => {
    expect(estimateRttMs([dl(0, 40, 10, 50), dl(5, 60, 10, 50), dl(9, 2000, 10, 50)])).toBe(60);
    expect(estimateRttMs([dl(0, 40, 10, 50)])).toBeNull();
  });
});

describe("estimateKbps", () => {
  it("counts overlapping downloads as one connection", () => {
    // Ten 100 KB files arriving together over the same 100 ms: 1 MB in
    // 0.1 s is 80 Mbps, not ten slow 8 Mbps links.
    const burst = Array.from({ length: 10 }, (_, i) => dl(i, 20, 100 - i, 100));
    expect(estimateKbps(burst)!).toBeGreaterThan(70_000);
  });

  it("leaves out idle time between downloads", () => {
    // 200 KB over 100 ms, then 200 KB over 100 ms ten seconds later.
    expect(estimateKbps([dl(0, 20, 100, 200), dl(10_000, 20, 100, 200)])).toBeCloseTo(16_000, 0);
  });

  it("doesn't count a photo's wait for its first resize as a slow network", () => {
    const resized = { ...dl(0, 1500, 20, 80), image: true };
    expect(estimateRttMs([dl(0, 40, 10, 50), dl(5, 60, 10, 50), dl(9, 50, 10, 50), resized, resized])).toBe(50);
  });

  it("needs enough bytes to say anything", () => {
    expect(estimateKbps([dl(0, 20, 5000, 40)])).toBeNull();
  });
});

describe("isSlowNetwork", () => {
  const wifi = [dl(0, 30, 40, 120), dl(2, 35, 50, 150), dl(4, 28, 30, 90)];
  const oneBar = [dl(0, 900, 1500, 120), dl(2, 1100, 1800, 150), dl(4, 850, 900, 90)];
  const thinPipe = [dl(0, 150, 6000, 200), dl(10, 160, 5800, 150), dl(20, 170, 5500, 120)];

  it("isn't slow on a good connection, or with nothing measured yet", () => {
    expect(isSlowNetwork(wifi)).toBe(false);
    expect(isSlowNetwork([])).toBe(false);
  });

  it("is slow when round trips are long or the pipe is thin", () => {
    expect(isSlowNetwork(oneBar)).toBe(true);
    expect(isSlowNetwork(thinPipe)).toBe(true);
  });

  it("trusts what the system reports, where it reports anything", () => {
    expect(isSlowNetwork(wifi, { saveData: true })).toBe(true);
    expect(isSlowNetwork(wifi, { effectiveType: "3g" })).toBe(true);
    expect(isSlowNetwork(wifi, { effectiveType: "4g" })).toBe(false);
  });
});
