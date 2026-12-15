"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SorzaLoader } from "@/components/ui/sorza-loader";
import {
  classifyGesture,
  pullOffset,
  pullProgress,
  PULL_REFRESH_EVENT,
  PULL_THRESHOLD,
  type PullRefreshDetail,
} from "@/lib/shell/pull-refresh";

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

const EASE = "cubic-bezier(.2,.8,.2,1)";

/** Moves the indicator, and slides the content being pulled down by the
 * same amount, so the logo always sits in the gap that opens above the
 * page and never over its text. Written straight to style: no re-render
 * on every touch frame. */
function paintIndicator(
  el: HTMLElement | null,
  content: HTMLElement | null,
  offset: number,
  animate: boolean,
  inset = 0,
  cover = 0,
  pad = 0,
) {
  if (!el) return;
  const p = pullProgress(offset);
  el.style.transition = animate ? `transform 260ms ${EASE}, opacity 200ms` : "none";
  // Centered in the gap: from the header (or the feed's chips) down to
  // where the page's content now starts, its own top space included.
  el.style.transform = `translate3d(-50%, ${inset + (offset + pad) / 2 - 22}px, 0) scale(${0.6 + 0.4 * p})`;
  el.style.opacity = String(offset <= 0 ? 0 : Math.min(1, p * 1.4));
  // Hidden, the mark holds still (globals.css, [data-loader-idle]).
  el.toggleAttribute("data-loader-idle", offset <= 0);
  if (!content) return;
  content.style.transition = animate ? `transform 260ms ${EASE}` : "none";
  // Content that runs under the header, or has controls floating over its
  // top (data-pull-inset, the feed's category chips), slides further by
  // what covers it, so the gap opens below all of that.
  content.style.transform = `translate3d(0, ${offset + cover * Math.min(1, p)}px, 0)`;
  if (offset <= 0) {
    // Drop the transform once it's back, so it doesn't change how
    // anything fixed inside the page is positioned.
    setTimeout(() => {
      if (content.style.transform === "translate3d(0px, 0px, 0px)") {
        content.style.transform = "";
        content.style.transition = "";
      }
    }, animate ? 300 : 0);
  }
}

/** How far below the header the page's first visible thing (text, a
 * photo, a button) sits: the room a page already leaves at its top. */
function topSpace(content: HTMLElement, headerBottom: number): number {
  let first = Infinity;
  const els = content.querySelectorAll("h1,h2,h3,p,span,a,button,img,video,svg,input,li");
  for (let i = 0; i < els.length && i < 300; i++) {
    const r = els[i].getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || r.bottom <= headerBottom) continue;
    if (r.top < first) first = r.top;
  }
  return Number.isFinite(first) ? Math.min(Math.max(0, first - headerBottom), 120) : 0;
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
  // A screen's own refresh (see PULL_REFRESH_EVENT) still in flight.
  const [ownPending, setOwnPending] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  // What slides down with the pull: the scroll box being pulled, or the
  // page's <main> when the page itself scrolls.
  const content = useRef<HTMLElement | null>(null);
  const inset = useRef(0);
  const cover = useRef(0);
  const pad = useRef(0);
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
      content.current = (scroller as HTMLElement | null) ?? document.querySelector("main");
      // Only content that opts in (data-pull-inset: the feed, whose photos
      // really do start under the header and chips) slides further. Most
      // scroll boxes also start under the header but pad their content
      // below it, and sliding those further only opens an empty gap.
      const optIn = content.current?.dataset.pullInset;
      inset.current = optIn ? Number(optIn) || 0 : 0;
      if (optIn) {
        // How far the content's top sits under the header (the
        // indicator's own top edge is the header's bottom).
        const headerBottom = wrap.current?.offsetTop ?? 0;
        const contentTop = content.current?.getBoundingClientRect().top ?? headerBottom;
        cover.current = Math.max(0, headerBottom - contentTop) + inset.current;
        pad.current = 0;
      } else {
        cover.current = 0;
        pad.current = content.current ? topSpace(content.current, wrap.current?.offsetTop ?? 0) : 0;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      state = "deciding";
    }

    function onMove(e: TouchEvent) {
      if (state === "idle") return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      // A downward drag from the top is ours: stop iOS's own rubber-band
      // bounce, or the page moves twice as far as the pull and the logo
      // ends up nowhere near the gap.
      if (e.cancelable && dy > 0 && dy >= Math.abs(dx) && (state === "pulling" || atTop(scroller))) e.preventDefault();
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
      paintIndicator(wrap.current, content.current, offset, false, inset.current, cover.current, pad.current);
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
        paintIndicator(wrap.current, content.current, PULL_THRESHOLD, true, inset.current, cover.current, pad.current);
        setRefreshing(true);
        const detail: PullRefreshDetail = { content: content.current, promise: null };
        const claimed = !window.dispatchEvent(new CustomEvent(PULL_REFRESH_EVENT, { cancelable: true, detail }));
        if (claimed && detail.promise) {
          setOwnPending(true);
          detail.promise.catch(() => {}).finally(() => setOwnPending(false));
        } else {
          startTransition(() => router.refresh());
        }
      } else {
        paintIndicator(wrap.current, content.current, 0, true, inset.current, cover.current, pad.current);
      }
      offset = 0;
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    // Not passive: it has to be able to stop the native bounce (above).
    document.addEventListener("touchmove", onMove, { passive: false });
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
    if (!refreshing || isPending || ownPending) return;
    const wait = Math.max(0, 450 - (Date.now() - shownAt.current));
    const t = setTimeout(() => {
      paintIndicator(wrap.current, content.current, 0, true, inset.current, cover.current, pad.current);
      setRefreshing(false);
      busy.current = false;
    }, wait);
    return () => clearTimeout(t);
  }, [refreshing, isPending, ownPending]);

  return (
    <div
      ref={wrap}
      data-loader-idle=""
      aria-hidden={!refreshing}
      className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+3.5rem)] z-40 flex h-11 w-11 items-center justify-center text-foreground opacity-0 [filter:drop-shadow(0_2px_10px_rgba(0,0,0,.7))]"
      style={{ transform: "translate3d(-50%, -48px, 0) scale(0.6)" }}
    >
      <SorzaLoader className="h-10 w-10" label={refreshing ? "Refreshing" : "Pull to refresh"} />
    </div>
  );
}
