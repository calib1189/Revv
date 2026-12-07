// Smoothness numbers from real phones (features/perf/perf-probe.tsx), so
// "it doesn't feel smooth" can be fixed from measurements instead of
// guesses. Only timings are kept: no content, nothing about what was
// on screen.

/** What was scrolling when frames were measured. */
export type ScrollKind = "feed" | "tabs" | "page";
export const SCROLL_KINDS: readonly ScrollKind[] = ["feed", "tabs", "page"];

/** A frame slower than this is one you can see stutter (a 60 Hz frame is
 * ~16.7 ms; two missed in a row is ~33 ms). */
export const JANK_MS = 25;
/** A visible hitch. */
export const SEVERE_MS = 50;

export interface FrameStats {
  /** Frames measured. */
  frames: number;
  /** Frames slower than JANK_MS. */
  jank: number;
  /** Frames slower than SEVERE_MS. */
  severe: number;
  /** The slowest frame, ms. */
  worst: number;
  /** Time spent scrolling, ms. */
  ms: number;
  /** Separate scrolls (a swipe, a fling). */
  sessions: number;
  /** Of the janky frames, how many were among the first three of a
   * scroll: work set off by the scroll starting, not by what scrolls. */
  startJank: number;
}

export function emptyFrameStats(): FrameStats {
  return { frames: 0, jank: 0, severe: 0, worst: 0, ms: 0, sessions: 0, startJank: 0 };
}

/** Adds one frame interval (ms between two animation frames).
 * `frameInScroll` counts from 0 at the start of each scroll. */
export function addFrame(stats: FrameStats, interval: number, frameInScroll = 99): void {
  if (!(interval > 0) || interval > 1000) return; // a backgrounded tab, not a frame
  stats.frames += 1;
  stats.ms += interval;
  if (frameInScroll === 0) stats.sessions += 1;
  if (interval > JANK_MS) {
    stats.jank += 1;
    if (frameInScroll < 3) stats.startJank += 1;
  }
  if (interval > SEVERE_MS) stats.severe += 1;
  if (interval > stats.worst) stats.worst = interval;
}

/** A tap on a link, to the moment the next screen was on screen. */
export interface TapSample {
  /** The kind of screen it opened (first path segment), never the id. */
  to: string;
  ms: number;
}

/** "/garage/abc-123?x=1" -> "garage". Ids and queries are dropped. */
export function screenKind(href: string): string {
  const path = href.split(/[?#]/)[0] ?? "";
  const first = path.split("/").filter(Boolean)[0] ?? "home";
  return /^[a-z][a-z-]{0,23}$/.test(first) ? first : "other";
}

/** One visible hitch, to see when and where they happen. */
export interface Hitch {
  /** "feed" | "tabs" | "page", or "stall" for a busy main thread with
   * nothing scrolling. */
  kind: ScrollKind | "stall";
  ms: number;
  /** Seconds since the page loaded. */
  at: number;
  /** For a scroll: which frame of it (0 = the first). */
  frame?: number;
  /** The screen it happened on (screenKind of the address). */
  screen?: string;
}

export interface PerfSample {
  scroll: Partial<Record<ScrollKind, FrameStats>>;
  /** The same frames again, split by the screen they were on
   * (screenKind: "garage", "leaderboard", "u"...), so a slow screen can
   * be named instead of guessed. A tab swipe counts toward the tab it
   * started on. */
  byScreen?: Record<string, FrameStats>;
  /** Main-thread stall ms, split the same way. */
  stallByScreen?: Record<string, number>;
  taps: TapSample[];
  /** Main-thread stalls (a 100 ms timer firing more than 100 ms late),
   * total ms over the sample. */
  stallMs: number;
  /** Of stallMs, how much fell in the first 15 s after the page loaded. */
  stallEarlyMs?: number;
  hitches?: Hitch[];
  /** Load to interactive for this page, ms; set on the first sample. */
  bootMs?: number;
  device: string;
}

const MAX_TAPS = 30;
const MAX_SCREENS = 12;
const MAX_HITCHES = 20;

function num(v: unknown, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v) : null;
}

/** What the server accepts: known fields only, numbers in range. Null
 * when there's nothing worth storing. */
function cleanFrameStats(raw: unknown): FrameStats | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const frames = num(s.frames, 100_000);
  const jank = num(s.jank, 100_000);
  const severe = num(s.severe, 100_000);
  const worst = num(s.worst, 1000);
  const ms = num(s.ms, 3_600_000);
  if (frames === null || jank === null || severe === null || worst === null || ms === null || frames === 0) return null;
  const sessions = num(s.sessions, 100_000) ?? 0;
  const startJank = num(s.startJank, 100_000) ?? 0;
  return {
    frames,
    jank: Math.min(jank, frames),
    severe: Math.min(severe, jank, frames),
    worst,
    ms,
    sessions: Math.min(sessions, frames),
    startJank: Math.min(startJank, jank, frames),
  };
}

/** A screen name as screenKind makes it, or null. */
function cleanScreen(v: unknown): string | null {
  return typeof v === "string" && /^[a-z][a-z-]{0,23}$/.test(v) ? v : null;
}

export function cleanPerfSample(raw: unknown): PerfSample | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const scroll: Partial<Record<ScrollKind, FrameStats>> = {};
  const rawScroll = (r.scroll && typeof r.scroll === "object" ? r.scroll : {}) as Record<string, unknown>;
  for (const kind of SCROLL_KINDS) {
    const stats = cleanFrameStats(rawScroll[kind]);
    if (stats) scroll[kind] = stats;
  }
  const byScreen: Record<string, FrameStats> = {};
  if (r.byScreen && typeof r.byScreen === "object") {
    for (const [key, value] of Object.entries(r.byScreen as Record<string, unknown>).slice(0, MAX_SCREENS)) {
      const screen = cleanScreen(key);
      const stats = cleanFrameStats(value);
      if (screen && stats) byScreen[screen] = stats;
    }
  }
  const stallByScreen: Record<string, number> = {};
  if (r.stallByScreen && typeof r.stallByScreen === "object") {
    for (const [key, value] of Object.entries(r.stallByScreen as Record<string, unknown>).slice(0, MAX_SCREENS)) {
      const screen = cleanScreen(key);
      const ms = num(value, 3_600_000);
      if (screen && ms) stallByScreen[screen] = ms;
    }
  }
  const taps: TapSample[] = [];
  if (Array.isArray(r.taps)) {
    for (const t of r.taps.slice(0, MAX_TAPS)) {
      if (!t || typeof t !== "object") continue;
      const to = (t as Record<string, unknown>).to;
      const ms = num((t as Record<string, unknown>).ms, 30_000);
      if (typeof to !== "string" || ms === null) continue;
      taps.push({ to: screenKind(`/${to}`), ms });
    }
  }
  const stallMs = num(r.stallMs, 3_600_000) ?? 0;
  const stallEarlyMs = num(r.stallEarlyMs, 3_600_000);
  const hitches: Hitch[] = [];
  if (Array.isArray(r.hitches)) {
    for (const h of r.hitches.slice(0, MAX_HITCHES)) {
      if (!h || typeof h !== "object") continue;
      const o = h as Record<string, unknown>;
      const kind = o.kind;
      const ms = num(o.ms, 60_000);
      const at = num(o.at, 86_400);
      const frame = num(o.frame, 100_000);
      const screen = cleanScreen(o.screen);
      if ((kind !== "stall" && !SCROLL_KINDS.includes(kind as ScrollKind)) || ms === null || at === null) continue;
      hitches.push({
        kind: kind as Hitch["kind"],
        ms,
        at,
        ...(frame !== null ? { frame } : {}),
        ...(screen ? { screen } : {}),
      });
    }
  }
  const bootMs = num(r.bootMs, 120_000);
  const device = typeof r.device === "string" ? r.device.replace(/[^\w .,;:()/-]/g, "").slice(0, 60) : "";
  if (Object.keys(scroll).length === 0 && taps.length === 0 && stallMs === 0 && bootMs === null) return null;
  return {
    scroll,
    ...(Object.keys(byScreen).length ? { byScreen } : {}),
    ...(Object.keys(stallByScreen).length ? { stallByScreen } : {}),
    taps,
    stallMs,
    ...(stallEarlyMs !== null ? { stallEarlyMs: Math.min(stallEarlyMs, stallMs) } : {}),
    ...(hitches.length ? { hitches } : {}),
    ...(bootMs !== null ? { bootMs } : {}),
    device,
  };
}

/** "iPhone; iOS 18.1" from a user agent, without the rest of it. */
export function deviceLabel(userAgent: string): string {
  const ios = userAgent.match(/(iPhone|iPad)[^)]*OS (\d+)[_.](\d+)/);
  if (ios) return `${ios[1]}; iOS ${ios[2]}.${ios[3]}`;
  const android = userAgent.match(/Android (\d+(?:\.\d+)?)(?:; ([^;)]+))?/);
  if (android) return `Android ${android[1]}${android[2] ? `; ${android[2].trim()}` : ""}`.slice(0, 60);
  return "other";
}
