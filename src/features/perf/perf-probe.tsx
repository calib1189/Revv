"use client";

import { useEffect } from "react";
import {
  addFrame,
  deviceLabel,
  emptyFrameStats,
  screenKind,
  SEVERE_MS,
  type FrameStats,
  type Hitch,
  type PerfSample,
  type ScrollKind,
  type TapSample,
} from "@/lib/perf/samples";

const SEND_EVERY_MS = 30_000;
/** A scroll counts as over once nothing has moved for this long. */
const SCROLL_IDLE_MS = 200;
const STALL_TICK_MS = 100;

/** Measures how smooth the app really is on a phone, in the background:
 * dropped frames while the Feed, the tab pager or a page scrolls, how
 * long a tap on a link takes to put the next screen up, and main-thread
 * stalls. Sends the numbers (never content) to /api/events/perf every
 * 30 seconds, and when the app goes to the background. Only inside the
 * iPhone and Android apps, for someone signed in. Costs nothing while
 * nothing scrolls: the frame loop only runs during a scroll. */
export function PerfProbe() {
  useEffect(() => {
    let stopped = false;
    let cleanup: (() => void) | null = null;
    // native-app-bridge adds the class once it knows it's in the app.
    const started = performance.now();
    const wait = window.setInterval(() => {
      if (document.documentElement.classList.contains("native-app")) {
        window.clearInterval(wait);
        if (!stopped) cleanup = startProbe();
      } else if (performance.now() - started > 5000) {
        window.clearInterval(wait);
      }
    }, 250);
    return () => {
      stopped = true;
      window.clearInterval(wait);
      cleanup?.();
    };
  }, []);
  return null;
}

function startProbe(): () => void {
  let scroll: Partial<Record<ScrollKind, FrameStats>> = {};
  let byScreen: Record<string, FrameStats> = {};
  let stallByScreen: Record<string, number> = {};
  const screenNow = () => screenKind(location.pathname);
  let taps: TapSample[] = [];
  let stallMs = 0;
  let stallEarlyMs = 0;
  let hitches: Hitch[] = [];
  const hitch = (h: Hitch) => {
    if (hitches.length < 20) hitches.push(h);
  };
  const since = () => Math.round(performance.now() / 100) / 10;
  // Load to this point is roughly how long the page took to become
  // usable; reported once, with the first sample.
  let bootMs: number | undefined = Math.round(performance.now());
  const device = deviceLabel(navigator.userAgent);

  // Frames, only while something scrolls.
  let kind: ScrollKind = "page";
  let lastScroll = 0;
  let looping = false;
  function frameLoop() {
    looping = true;
    let last = -1;
    let frame = 0;
    // Where the scroll started: a tab swipe changes the address as it
    // lands, and its frames belong to the tab it left.
    const screen = screenNow();
    const tick = (now: number) => {
      if (last >= 0) {
        const stats = (scroll[kind] ??= emptyFrameStats());
        const interval = now - last;
        addFrame(stats, interval, frame);
        addFrame((byScreen[screen] ??= emptyFrameStats()), interval, frame);
        if (interval > SEVERE_MS && interval <= 1000) hitch({ kind, ms: Math.round(interval), at: since(), frame, screen });
        frame += 1;
      }
      last = now;
      if (performance.now() - lastScroll < SCROLL_IDLE_MS) requestAnimationFrame(tick);
      else looping = false;
    };
    requestAnimationFrame(tick);
  }
  function onScroll(e: Event) {
    const target = e.target;
    kind =
      target instanceof HTMLElement && target.classList.contains("feed-scroller")
        ? "feed"
        : target instanceof HTMLElement && target.hasAttribute("data-tab-pager")
          ? "tabs"
          : "page";
    lastScroll = performance.now();
    if (!looping) frameLoop();
  }
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });

  // A tap on a link, until the next screen is up.
  function onClick(e: MouseEvent) {
    const link = (e.target as Element | null)?.closest?.("a[href]");
    if (!(link instanceof HTMLAnchorElement) || link.target === "_blank" || link.origin !== location.origin) return;
    if (link.pathname === location.pathname) return;
    const from = location.pathname;
    const t0 = performance.now();
    const to = screenKind(link.pathname);
    const watch = () => {
      const elapsed = performance.now() - t0;
      if (elapsed > 10_000) return;
      if (location.pathname === from) {
        requestAnimationFrame(watch);
        return;
      }
      // Two frames after the URL changes: the new screen has been painted.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (taps.length < 30) taps.push({ to, ms: Math.round(performance.now() - t0) });
        }),
      );
    };
    requestAnimationFrame(watch);
  }
  document.addEventListener("click", onClick, { capture: true });

  // Stalls: a 100 ms timer that fires late means the main thread was busy.
  let expected = performance.now() + STALL_TICK_MS;
  const stallTimer = window.setInterval(() => {
    const now = performance.now();
    const late = now - expected;
    if (late > STALL_TICK_MS && late < 5000 && document.visibilityState === "visible") {
      stallMs += late;
      const screen = screenNow();
      stallByScreen[screen] = (stallByScreen[screen] ?? 0) + late;
      if (now < 15_000) stallEarlyMs += late;
      if (!looping && late > 200) hitch({ kind: "stall", ms: Math.round(late), at: since(), screen: screenNow() });
    }
    expected = now + STALL_TICK_MS;
  }, STALL_TICK_MS);

  function send() {
    const hasData = Object.keys(scroll).length > 0 || taps.length > 0 || stallMs > 0 || bootMs !== undefined;
    if (!hasData) return;
    const stallRounded = Object.fromEntries(
      Object.entries(stallByScreen).map(([k, v]) => [k, Math.round(v)] as const).filter(([, v]) => v > 0),
    );
    const sample: PerfSample = {
      scroll,
      ...(Object.keys(byScreen).length ? { byScreen } : {}),
      ...(Object.keys(stallRounded).length ? { stallByScreen: stallRounded } : {}),
      taps,
      stallMs: Math.round(stallMs),
      ...(stallEarlyMs ? { stallEarlyMs: Math.round(stallEarlyMs) } : {}),
      ...(hitches.length ? { hitches } : {}),
      device,
      ...(bootMs !== undefined ? { bootMs } : {}),
    };
    try {
      const body = JSON.stringify(sample);
      if (!navigator.sendBeacon?.("/api/events/perf", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/events/perf", { method: "POST", body, keepalive: true }).catch(() => {});
      }
    } catch {
      // Measuring must never break the app.
    }
    scroll = {};
    byScreen = {};
    stallByScreen = {};
    taps = [];
    stallMs = 0;
    stallEarlyMs = 0;
    hitches = [];
    bootMs = undefined;
  }
  const sendTimer = window.setInterval(send, SEND_EVERY_MS);
  const onHide = () => {
    if (document.visibilityState === "hidden") send();
  };
  document.addEventListener("visibilitychange", onHide);

  return () => {
    send();
    document.removeEventListener("scroll", onScroll, { capture: true });
    document.removeEventListener("click", onClick, { capture: true });
    document.removeEventListener("visibilitychange", onHide);
    window.clearInterval(stallTimer);
    window.clearInterval(sendTimer);
  };
}
