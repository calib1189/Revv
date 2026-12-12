"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { classifyGesture, pullOffset, pullProgress, PULL_THRESHOLD } from "@/lib/shell/pull-refresh";

/** Touches that start in any of these never pull: things that take their
 * own drags (editors, maps, sliders, text), anything open on top of the
 * page, and anything that opts out with data-no-pull. */
const NO_PULL = [
  "[data-no-pull]",
  "[role=dialog]",
  "input",
  "textarea",
  "select",
  "canvas",
  "[contenteditable=true]",
  "input[type=range]",
].join(",");

/** The nearest box that scrolls vertically, from the touch outward; null
 * means the page itself scrolls. */
function verticalScroller(from: Element | null): Element | null {
  for (let el = from; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const oy = getComputedStyle(el).overflowY;
    if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
  }
  return null;
}

/** Moves the indicator without re-rendering on every touch frame. */
function paintIndicator(el: HTMLElement | null, arrow: HTMLElement | null, offset: number, animate: boolean) {
  if (!el) return;
  const p = pullProgress(offset);
  el.style.transition = animate ? "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 200ms" : "none";
  el.style.transform = `translate3d(-50%, ${offset - 48}px, 0) scale(${0.6 + 0.4 * p})`;
  el.style.opacity = String(offset <= 0 ? 0 : Math.min(1, p * 1.4));
  if (arrow) {
    arrow.style.transform = `rotate(${p >= 1 ? 180 : p * 150}deg)`;
    arrow.style.color = p >= 1 ? "var(--color-accent)" : "";
  }
}

function atTop(scroller: Element | null): boolean {
  return scroller ? scroller.scrollTop <= 0 : window.scrollY <= 0;
}

/**
 * Pull down from the top of any screen to refresh it, the way native apps
 * do. Works with every scroll box in the app (the tab panels each scroll
 * on their own), only starts from the very top, and gets out of the way
 * of sideways swipes. Releasing past the line re-fetches the screen's
 * data (router.refresh) and the spinner stays until it's in.
 */
export function PullToRefresh() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [refreshing, setRefreshing] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const arrow = useRef<HTMLSpanElement>(null);
  const busy = useRef(false);
  const shownAt = useRef(0);

  useEffect(() => {
    let startX = 0;
    let startY = 0;
    let scroller: Element | null = null;
    let state: "idle" | "deciding" | "pulling" = "idle";
    let offset = 0;

    function onStart(e: TouchEvent) {
      state = "idle";
      if (busy.current || e.touches.length !== 1) return;
      const target = e.target as Element | null;
      if (!target || target.closest(NO_PULL)) return;
      // A sheet or menu open on top locks the page.
      if (document.body.style.overflow === "hidden") return;
      scroller = verticalScroller(target);
      if (!atTop(scroller)) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      state = "deciding";
    }

    function onMove(e: TouchEvent) {
      if (state === "idle") return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (state === "deciding") {
        const kind = classifyGesture(dx, dy);
        if (kind === null) return;
        if (kind === "other" || !atTop(scroller)) {
          state = "idle";
          return;
        }
        state = "pulling";
        startY = e.touches[0].clientY;
      }
      offset = pullOffset(e.touches[0].clientY - startY);
      paintIndicator(wrap.current, arrow.current, offset, false);
    }

    function onEnd() {
      if (state !== "pulling") {
        state = "idle";
        return;
      }
      state = "idle";
      if (offset >= PULL_THRESHOLD) {
        busy.current = true;
        shownAt.current = Date.now();
        paintIndicator(wrap.current, arrow.current, PULL_THRESHOLD, true);
        setRefreshing(true);
        startTransition(() => router.refresh());
      } else {
        paintIndicator(wrap.current, arrow.current, 0, true);
      }
      offset = 0;
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    document.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [router]);

  // Once the fresh data is in (and the spinner has been seen for a beat),
  // tuck the indicator away.
  useEffect(() => {
    if (!refreshing || isPending) return;
    const wait = Math.max(0, 450 - (Date.now() - shownAt.current));
    const t = setTimeout(() => {
      paintIndicator(wrap.current, arrow.current, 0, true);
      setRefreshing(false);
      busy.current = false;
    }, wait);
    return () => clearTimeout(t);
  }, [refreshing, isPending]);

  return (
    <div
      ref={wrap}
      aria-hidden={!refreshing}
      role={refreshing ? "status" : undefined}
      aria-label={refreshing ? "Refreshing" : undefined}
      className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+3.5rem)] z-40 flex h-10 w-10 items-center justify-center rounded-full bg-[#1c1c1f] text-foreground opacity-0 shadow-[0_6px_20px_rgba(0,0,0,.45)] ring-1 ring-white/10"
      style={{ transform: "translate3d(-50%, -48px, 0) scale(0.6)" }}
    >
      {refreshing ? (
        <span className="h-[18px] w-[18px] rounded-full border-2 border-foreground/20 border-t-accent motion-safe:animate-spin" />
      ) : (
        <span ref={arrow} className="flex transition-colors duration-150">
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 5v14M6 13l6 6 6-6" />
          </svg>
        </span>
      )}
    </div>
  );
}
