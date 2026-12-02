"use client";

import { useCallback, useEffect, useState } from "react";
import { PulseIcon } from "@/components/ui/icons";
import { useTabPagerContext } from "@/components/shell/tab-pager-context";
import { TAB_HREFS } from "@/components/shell/tab-order";
import { hasNews } from "@/lib/garage/pulse";
import { dailyDateKey } from "@/lib/daily/day";
import type { PulseData } from "@/lib/garage/load-pulse";
import { PulseSheet } from "@/features/garage/pulse/pulse-sheet";
import { PulseContent } from "@/features/garage/pulse/pulse-content";

const FEED_INDEX = TAB_HREFS.indexOf("/feed");
const seenKey = (userId: string) => `sorza-pulse-seen:${userId}`;

/** The Garage Pulse's button (top of the Garage) and the sheet it opens.
 * The sheet also opens by itself, once a day: the first time the app is
 * opened that day, on whichever tab it opens to (the Garage panel is
 * mounted behind every tab, so this lives here). Dismissing that daily
 * one (Done, tap outside, swipe down) goes straight to the Feed; opened
 * from the button, it just closes back to the Garage. A row inside it
 * still goes where it points. Which day it last opened is kept in the
 * browser, as a per-device convenience. */
export function PulseLauncher({ data }: { data: PulseData }) {
  const [open, setOpen] = useState(false);
  const [daily, setDaily] = useState(false);
  const { activeIndex, requestScrollToIndex } = useTabPagerContext();
  const onPager = activeIndex !== null;
  const news = hasNews(data.rows) || data.today.chestReady;
  const close = useCallback(() => setOpen(false), []);
  const dismiss = useCallback(() => {
    setOpen(false);
    if (daily) requestScrollToIndex(FEED_INDEX);
  }, [daily, requestScrollToIndex]);

  useEffect(() => {
    if (!onPager) return;
    // Today by the phone's own clock, not the page's: a Garage restored
    // from the saved copy (instant open) can carry yesterday's date.
    const today = dailyDateKey(new Date());
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(seenKey(data.userId));
    } catch {
      // No storage: it opens on each visit to the Garage until it can remember.
    }
    if (seen === today) return;
    // Give the tab a beat to settle, and never stack on another dialog (a
    // welcome pop-up, an announcement): wait for it to close, then open.
    let timer = 0;
    const tryOpen = () => {
      if (document.querySelector('[role="dialog"]')) {
        timer = window.setTimeout(tryOpen, 1200);
        return;
      }
      try {
        localStorage.setItem(seenKey(data.userId), today);
      } catch {
        // See above.
      }
      setDaily(true);
      setOpen(true);
    };
    timer = window.setTimeout(tryOpen, 700);
    return () => clearTimeout(timer);
  }, [onPager, data.userId]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDaily(false);
          setOpen(true);
        }}
        aria-label={news ? "Open your pulse, new updates" : "Open your pulse"}
        className="pressable relative mb-1 flex h-10 items-center gap-1.5 rounded-full bg-foreground/[0.08] pl-3 pr-3.5 text-[0.8125rem] font-semibold"
      >
        <PulseIcon className="h-[18px] w-[18px] text-accent" />
        Pulse
        {news && <span aria-hidden className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-accent ring-2 ring-background" />}
      </button>
      <PulseSheet open={open} onClose={dismiss}>
        <PulseContent data={data} onClose={close} />
      </PulseSheet>
    </>
  );
}
