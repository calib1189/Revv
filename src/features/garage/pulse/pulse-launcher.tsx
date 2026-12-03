"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PulseIcon } from "@/components/ui/icons";
import { useTabPagerContext } from "@/components/shell/tab-pager-context";
import { TAB_HREFS } from "@/components/shell/tab-order";
import { hasNews } from "@/lib/garage/pulse";
import { dailyDateKey } from "@/lib/daily/day";
import type { PulseData } from "@/lib/garage/load-pulse";
import { PulseSheet } from "@/features/garage/pulse/pulse-sheet";
import { PulseContent } from "@/features/garage/pulse/pulse-content";
import { checkInAction, type CheckIn } from "@/features/garage/pulse/check-in-actions";

const FEED_INDEX = TAB_HREFS.indexOf("/feed");
const seenKey = (userId: string) => `sorza-pulse-seen:${userId}`;
const chestKey = (userId: string) => `sorza-pulse-chest:${userId}`;

/** The Garage Pulse's button (top of the Garage) and the sheet it opens.
 * The sheet also opens by itself: the first time the app is opened each
 * day, and whenever a garage is ready to open that it hasn't shown yet
 * (including a new day starting while the app is open or in the
 * background), on whichever tab it's on (the Garage panel is mounted
 * behind every tab, so this lives here). Dismissing that daily
 * one (Done, tap outside, swipe down) goes straight to the Feed; opened
 * from the button, it just closes back to the Garage. A row inside it
 * still goes where it points. Which day it last opened is kept in the
 * browser, as a per-device convenience; `?pulse` in the address opens it
 * regardless (the streak pushes link there).
 *
 * Mounting checks you in for the day: that keeps the streak and draws
 * today's garage, which the sheet shows at the top, ready to open. */
export function PulseLauncher({ data }: { data: PulseData }) {
  const [open, setOpen] = useState(false);
  const [daily, setDaily] = useState(false);
  // Null until the check-in answers; the sheet shows the garage loading.
  const [checkIn, setCheckIn] = useState<CheckIn | null>(null);
  const [checkInFailed, setCheckInFailed] = useState(false);
  // Offline or the server hiccupped: fall back to what the page loaded.
  const shownCheckIn: CheckIn | null =
    checkIn ?? (checkInFailed ? { streak: data.today.streak ?? { current: 0, activeToday: false }, chest: null } : null);
  const { activeIndex, requestScrollToIndex } = useTabPagerContext();
  const router = useRouter();
  const onPager = activeIndex !== null;
  const news = hasNews(data.rows) || data.today.chestReady || Boolean(checkIn?.chest);
  const close = useCallback(() => setOpen(false), []);
  const dismiss = useCallback(() => {
    setOpen(false);
    if (daily) requestScrollToIndex(FEED_INDEX);
  }, [daily, requestScrollToIndex]);

  // The Sorza day by the phone's own clock, not the page's: a Garage
  // restored from the saved copy (instant open) can carry yesterday's date.
  const [day, setDay] = useState(() => dailyDateKey(new Date()));
  const dayRef = useRef(day);
  const openRef = useRef(false);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  // The day the sheet last opened by itself in this session, so the day's
  // garage arriving a moment after that open doesn't open it twice.
  const autoOpenedDay = useRef<string | null>(null);
  const forcedRef = useRef(true);

  // A new day starts while the app is open, or the app comes back from the
  // background on a later day (a phone resumes it rather than reloading
  // it, so nothing else would notice): check in again, which draws the new
  // day's garage, and reload the Pulse's numbers.
  useEffect(() => {
    if (!onPager) return;
    const check = () => {
      if (document.visibilityState !== "visible") return;
      const now = dailyDateKey(new Date());
      if (now === dayRef.current) return;
      dayRef.current = now;
      setCheckIn(null);
      setCheckInFailed(false);
      setDay(now);
      router.refresh();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
    const interval = window.setInterval(check, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("focus", check);
      clearInterval(interval);
    };
  }, [onPager, router]);

  useEffect(() => {
    if (!onPager) return;
    let live = true;
    checkInAction()
      .then((result) => {
        if (live && result) setCheckIn(result);
      })
      .catch(() => {
        if (live) setCheckInFailed(true);
      });
    return () => {
      live = false;
    };
  }, [onPager, day]);

  // Opens by itself for the day's first visit, and the moment a garage is
  // ready that it hasn't shown yet (today's, drawn by the check-in).
  const chestDate = checkIn?.chest?.chestDate ?? null;
  useEffect(() => {
    if (!onPager) return;
    const forced = forcedRef.current && new URLSearchParams(window.location.search).has("pulse");
    let seen: string | null = null;
    let chestShown: string | null = null;
    try {
      seen = localStorage.getItem(seenKey(data.userId));
      chestShown = localStorage.getItem(chestKey(data.userId));
    } catch {
      // No storage: it opens on each visit to the Garage until it can remember.
    }
    const remember = () => {
      try {
        localStorage.setItem(seenKey(data.userId), day);
        if (chestDate) localStorage.setItem(chestKey(data.userId), chestDate);
      } catch {
        // See above.
      }
    };
    const dayDue = seen !== day;
    const chestDue = chestDate !== null && chestShown !== chestDate;
    if (!forced && !dayDue && !chestDue) return;
    // Already up, or it opened by itself today just before this garage
    // arrived: the garage is on the sheet (or was), so just note it.
    if (openRef.current || (!forced && !dayDue && chestDate === day && autoOpenedDay.current === day)) {
      remember();
      return;
    }
    // Give the tab a beat to settle, and never stack on another dialog (a
    // welcome pop-up, an announcement): wait for it to close, then open.
    // Only a dialog that's showing counts: every Feed post keeps its
    // comment sheet in the page while closed, marked aria-hidden, and
    // counting those kept the Pulse waiting forever.
    let timer = 0;
    const tryOpen = () => {
      if (document.querySelector('[role="dialog"]:not([aria-hidden="true"])')) {
        timer = window.setTimeout(tryOpen, 1200);
        return;
      }
      remember();
      forcedRef.current = false;
      autoOpenedDay.current = day;
      setDaily(true);
      setOpen(true);
    };
    timer = window.setTimeout(tryOpen, 700);
    return () => clearTimeout(timer);
  }, [onPager, data.userId, day, chestDate]);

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
        <PulseContent data={data} checkIn={shownCheckIn} onChestOpened={() => setCheckIn((c) => c && { ...c, chest: null })} onClose={close} />
      </PulseSheet>
    </>
  );
}
