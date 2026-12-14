/*
 * Is this phone on a slow connection right now?
 *
 * Preloading (other tabs' photos, the next feed video, whole screens
 * fetched ahead of a tap) makes a good connection feel instant, and makes
 * a bad one useless: on one bar of cellular those extra downloads take the
 * bandwidth the screen you're looking at needs, and nothing loads. Safari
 * and the iOS app's WebView don't expose navigator.connection, so on
 * iPhone the only way to know is to measure: this watches the app's own
 * downloads (the browser's Resource Timing) and works out the round-trip
 * time and throughput from them.
 *
 * Only same-origin /_next/ files count (scripts, styles, resized photos):
 * the browser gives full timings for those, and they come off Vercel's
 * CDN, so their time to first byte is network, not server work. Files
 * served from cache (transferSize 0) say nothing about the network and
 * are skipped. With too little to go on, the answer is "not slow": the
 * app behaves as it always has.
 */

export interface TransferSample {
  /** When the request went out, the first byte came back, and the last
   * byte arrived (ms, performance.now() clock). */
  requestStart: number;
  responseStart: number;
  responseEnd: number;
  /** Bytes over the wire. */
  bytes: number;
  /** A resized photo: the first resize of each one waits on the server,
   * so its time to first byte says nothing about the network and it only
   * counts toward throughput. */
  image?: boolean;
}

/** Round trips slower than this feel like one bar of signal. */
export const SLOW_RTT_MS = 600;
/** Below this many kilobits a second, a 300 KB screen takes 2+ seconds. */
export const SLOW_KBPS = 1200;
/** Measurements older than this are dropped: signal changes as you move. */
export const WINDOW_MS = 30_000;
/** How many samples it takes to trust a verdict. */
const MIN_RTT_SAMPLES = 3;
/** Throughput needs this many bytes in flight to mean anything. */
const MIN_THROUGHPUT_BYTES = 150_000;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The typical round trip: request out to first byte back. */
export function estimateRttMs(samples: readonly TransferSample[]): number | null {
  const rtts = samples.filter((s) => !s.image).map((s) => s.responseStart - s.requestStart).filter((v) => v > 0);
  return rtts.length >= MIN_RTT_SAMPLES ? median(rtts) : null;
}

/** Kilobits a second, across everything that was downloading: total bytes
 * over the time any of them was arriving (overlapping downloads share one
 * connection, so timing each file on its own would undercount a fast
 * link). */
export function estimateKbps(samples: readonly TransferSample[]): number | null {
  const bytes = samples.reduce((sum, s) => sum + s.bytes, 0);
  if (bytes < MIN_THROUGHPUT_BYTES) return null;
  // Merge the arrival windows so idle gaps between downloads don't count.
  const spans = samples.map((s) => [s.responseStart, s.responseEnd] as const).sort((a, b) => a[0] - b[0]);
  let busy = 0;
  let [start, end] = spans[0];
  for (const [s, e] of spans.slice(1)) {
    if (s > end) {
      busy += end - start;
      [start, end] = [s, e];
    } else if (e > end) end = e;
  }
  busy += end - start;
  if (busy <= 0) return null;
  return (bytes * 8) / busy;
}

interface ConnectionHint {
  saveData?: boolean;
  effectiveType?: string;
}

/** The verdict: slow if the system says so (Low Data Mode, a 2G/3G
 * class connection, where the browser reports one), or if what's been
 * measured is slow. */
export function isSlowNetwork(samples: readonly TransferSample[], hint?: ConnectionHint): boolean {
  if (hint?.saveData) return true;
  if (hint?.effectiveType && ["slow-2g", "2g", "3g"].includes(hint.effectiveType)) return true;
  const rtt = estimateRttMs(samples);
  if (rtt !== null && rtt > SLOW_RTT_MS) return true;
  const kbps = estimateKbps(samples);
  return kbps !== null && kbps < SLOW_KBPS;
}

let samples: TransferSample[] = [];
let watching = false;
let lastVerdict = false;
const listeners = new Set<() => void>();

/** Calls `listener` whenever the verdict flips (for useSlowNetwork). */
export function subscribeNetwork(listener: () => void): () => void {
  watch();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function record(entry: PerformanceResourceTiming) {
  if (!entry.transferSize || !entry.requestStart || !entry.responseStart) return;
  let path: string;
  try {
    const url = new URL(entry.name);
    if (url.origin !== window.location.origin) return;
    path = url.pathname;
  } catch {
    return;
  }
  if (!path.startsWith("/_next/static/") && !path.startsWith("/_next/image")) return;
  samples.push({
    requestStart: entry.requestStart,
    responseStart: entry.responseStart,
    responseEnd: entry.responseEnd,
    bytes: entry.transferSize,
    image: path.startsWith("/_next/image"),
  });
}

function watch() {
  if (watching || typeof window === "undefined" || typeof PerformanceObserver === "undefined") return;
  watching = true;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) record(entry as PerformanceResourceTiming);
      const verdict = slowNetworkNow();
      if (verdict !== lastVerdict) {
        lastVerdict = verdict;
        for (const listener of listeners) listener();
      }
    }).observe({ type: "resource", buffered: true });
  } catch {
    // Too old to observe resources: no measurements, never "slow".
  }
}

/** Whether the connection is slow right now. Starts measuring on its
 * first call (counting everything already downloaded since launch). */
export function slowNetworkNow(): boolean {
  if (typeof window === "undefined") return false;
  watch();
  const cutoff = performance.now() - WINDOW_MS;
  samples = samples.filter((s) => s.responseEnd >= cutoff);
  const hint = (navigator as Navigator & { connection?: ConnectionHint }).connection;
  return isSlowNetwork(samples, hint);
}

/** Starts measuring early (from the app shell), so the first verdict has
 * the launch's downloads to go on. */
export function startNetworkWatch(): void {
  watch();
}
