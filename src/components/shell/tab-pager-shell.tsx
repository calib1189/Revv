"use client";

import { preloadAllowedNow } from "@/lib/navigation/prefetch";
import { startNetworkWatch } from "@/lib/navigation/network";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useTabPagerContext } from "@/components/shell/tab-pager-context";
import { pagerStartIndex } from "@/components/shell/tab-order";
import { Footer } from "@/components/shell/footer";

export interface TabPagerTab {
  href: string;
  content: ReactNode;
}

export const HEADER_HEIGHT = "calc(3.5rem + env(safe-area-inset-top))";

/** The actual swipeable pager behind the top-level tabs (currently
 * Garage, Feed, Discover, Leaderboard — see tab-order.ts) — every panel
 * is mounted together in one native horizontal scroll-snap row, so
 * dragging slowly genuinely reveals the neighboring tab's real content
 * in real time and lets go to settle wherever you release, the way a
 * native app's tab pager does.
 * There's no custom drag-tracking JS driving that part at all — it's the
 * browser's own scroll physics; a canned animation (what this used to
 * be, via View Transitions) can only ever play after the fact and never
 * actually follow a slow drag.
 *
 * Rendered identically by every route that uses it (only `initialHref`
 * differs) — see tabs-shell-content.tsx for why. */
/** When, after launch, the other tabs' photos start loading (twice: their
 * content streams in, so a second pass catches what arrived late), and
 * how many per tab: the first screenful or so, not the whole page. */
const WARM_PASSES_MS = [1500, 4000];
const WARM_IMAGES_PER_TAB = 8;

export function TabPagerShell({
  tabs,
  initialHref,
  isAuthenticated,
}: {
  tabs: TabPagerTab[];
  initialHref: string;
  isAuthenticated: boolean;
}) {
  const hrefs = tabs.map((t) => t.href);
  const initialIndex = Math.max(0, hrefs.indexOf(initialHref));
  const { registerPager } = useTabPagerContext();
  const containerRef = useRef<HTMLDivElement>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  // The panel on screen. Every tab stays drawn and ready, so switching to
  // any of them never starts from scratch; the ones you're not on hold
  // their animations still ([data-pager-idle], globals.css) so they cost
  // the tab you're on nothing.
  const [settledIndex, setSettledIndex] = useState(initialIndex);
  // The panel actually opened on (see the layout effect below).
  const startIndexRef = useRef(initialIndex);

  // Until this runs, every panel is shifted left by CSS (see the
  // transform below) so the server-rendered HTML already shows the right
  // tab — the page is readable before any JavaScript has loaded, instead
  // of staying hidden until hydration. This then swaps that CSS shift for
  // the real scroll position before the browser paints, so nothing jumps.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // The CSS shift has to go first: while the panels are translated
    // left, the row has no scrollable width to its right, so setting
    // scrollLeft would be clamped back to 0 (Garage).
    for (const panel of Array.from(container.children)) {
      (panel as HTMLElement).style.transform = "";
    }
    // The address bar, not the route, says which tab you're on: back to a
    // history entry you'd swiped on renders the route it was opened as
    // under the URL the swipe left (tab-order.ts, pagerStartIndex).
    const start = pagerStartIndex(hrefs, window.location.pathname, initialHref);
    startIndexRef.current = start;
    container.scrollLeft = start * container.clientWidth;
    // Read here, not during render: on a router push the URL only changes
    // as the new page commits, after render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (start !== initialIndex) setSettledIndex(start);
    setReady(true);
    // Deliberately only on mount — this is initial positioning, not a
    // response to initialIndex changing later (it never does; each
    // route mounts its own shell instance).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Shortly after launch, every other tab's photos load too: off-screen
  // they're lazy, and a lazy image a few screens to the side otherwise
  // waits until you're already looking at it. Nearest tabs first.
  useEffect(() => {
    // Measure the connection from launch on (lib/navigation/network.ts).
    startNetworkWatch();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const start = startIndexRef.current;
    const others = hrefs
      .map((_, i) => i)
      .filter((i) => i !== start)
      .sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
    const timers = WARM_PASSES_MS.map((delay) =>
      window.setTimeout(() => {
        // On a slow connection the tab on screen needs every byte: the
        // others load their photos when you get to them, as they would
        // without this.
        if (!preloadAllowedNow()) return;
        for (const index of others) {
          const panel = containerRef.current?.children[index];
          if (!panel) continue;
          const lazy = Array.from(panel.querySelectorAll<HTMLImageElement>('img[loading="lazy"]'));
          for (const img of lazy.slice(0, WARM_IMAGES_PER_TAB)) img.loading = "eager";
          // A tab's first video (the Feed's opening post) buffers too, so
          // it plays the moment you get there. Just the one: videos are
          // big, and not on Low Data Mode or a 2G-class connection.
          const video = panel.querySelector<HTMLVideoElement>('video[preload="metadata"]');
          if (video) video.preload = "auto";
        }
      }, delay),
    );
    return () => timers.forEach((t) => window.clearTimeout(t));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // A tab tap lands on the tab at once, like Instagram's tabs: a glide
    // took ~0.5 s on an iPhone (measured, features/perf) and had to draw
    // every panel it passed. The target panel is drawn first (flushSync),
    // so the jump never shows a blank, still-hidden panel. Swiping is
    // untouched: it follows the finger.
    function scrollToIndex(index: number) {
      const el = containerRef.current;
      if (!el) return;
      flushSync(() => setSettledIndex(index));
      el.scrollTo({ left: index * el.clientWidth, behavior: "auto" });
      registerPager(index, scrollToIndex);
      // The URL follows at once rather than after the scroll settles.
      const href = hrefs[index];
      if (href && href !== window.location.pathname) window.history.replaceState(null, "", href);
    }

    function currentIndex() {
      const el = containerRef.current;
      if (!el || !el.clientWidth) return 0;
      return Math.round(el.scrollLeft / el.clientWidth);
    }

    registerPager(currentIndex(), scrollToIndex);

    function onScroll() {
      // Debounced rather than firing on every scroll frame — this only
      // needs to run once the drag/momentum has actually settled on a
      // panel, both for the tab bar's active-state highlight and for
      // the cosmetic URL update below.
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(settle, 120);
    }

    function settle() {
      settleTimerRef.current = null;
      const index = currentIndex();
      registerPager(index, scrollToIndex);
      setSettledIndex(index);
      const href = hrefs[index];
      if (href && href !== window.location.pathname) {
        // history.replaceState, not router.push/replace — this must
        // never trigger a real Next.js navigation. All five panels
        // are already mounted; re-navigating would remount this whole
        // shell and refetch every panel's data just to reflect a
        // scroll that already happened.
        window.history.replaceState(null, "", href);
      }
    }

    // A touch while the URL is still due to catch up with a swipe brings
    // it up to date now, before that touch's tap can start a navigation.
    // Next.js turns the replaceState above into a router "restore", and a
    // restore discards whatever navigation is in flight
    // (next/dist/client/components/app-router-instance.js, dispatchAction):
    // swipe to Garage, tap a car within the settle delay, and the timer
    // firing mid-load cancelled the car and left you on the tab.
    function onPointerDown() {
      if (!settleTimerRef.current) return;
      clearTimeout(settleTimerRef.current);
      settle();
    }

    container.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    return () => {
      container.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onPointerDown, { capture: true });
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      registerPager(null, scrollToIndex);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const slotHeight = isAuthenticated
    ? "h-[calc(100dvh-var(--bottom-nav-h))]"
    : "h-[100dvh]";

  return (
    <div
      className="relative"
      style={{ marginTop: `calc(-1 * ${HEADER_HEIGHT})` }}
    >
      <div
        ref={containerRef}
        // Lets the smoothness probe (features/perf) tell a tab swipe apart.
        data-tab-pager=""
        className={`no-scrollbar flex ${slotHeight} snap-x snap-mandatory overflow-x-auto`}
      >
        {tabs.map((tab, i) => {
          const isFeed = tab.href === "/feed";
          // The neighbours stay drawn so a swipe reveals them, but their
          // always-running decorations (tier rings and lines, animated
          // backdrops) hold still until they're the tab on screen:
          // globals.css, [data-pager-idle].
          const idle = ready && i !== settledIndex;
          return (
            <div
              key={tab.href}
              data-pager-idle={idle ? "" : undefined}
              // snap-always: a swipe moves one tab, never flings past one.
              className="h-full w-full flex-shrink-0 snap-center snap-always"
              style={{
                ...(ready || initialIndex === 0 ? {} : { transform: `translateX(-${initialIndex * 100}%)` }),
              }}
            >
              {isFeed ? (
                tab.content
              ) : (
                <div
                  className="flex h-full flex-col overflow-y-auto"
                  style={{ paddingTop: HEADER_HEIGHT }}
                >
                  <div className="flex flex-1 flex-col">{tab.content}</div>
                  {/* The layout-level Footer (app/layout.tsx) sits below
                      <main> in normal document flow, which is exactly
                      where it can no longer be reached from once a panel
                      here is a fixed-height, independently-scrolling box
                      — the outer page itself has no scroll left to give.
                      Repeating it inside each non-feed panel's own scroll
                      area keeps Terms/Privacy/Guidelines reachable
                      exactly as before. Feed skips this on purpose — a
                      full-bleed video feed showing a footer at the end
                      of its last loaded post isn't something TikTok-style
                      feeds do either. */}
                  <Footer />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
