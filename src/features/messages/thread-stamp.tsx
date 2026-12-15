"use client";

import { useSyncExternalStore } from "react";
import { relativeTime } from "@/lib/format/relative-time";

const subscribe = () => () => {};

/** "Today 9:41 PM", "Yesterday 3:12 PM", "Mon 8:05 AM", "Dec 3 7:30 PM":
 * the iMessage separator, in the viewer's own time zone. The server
 * doesn't know that zone, so it renders the relative time ("2h ago") and
 * the browser swaps in the clock time once it's running. */
export function ThreadStamp({ iso }: { iso: string }) {
  const onClient = useSyncExternalStore(subscribe, () => true, () => false);
  if (!onClient) return <>{relativeTime(iso)}</>;

  const at = new Date(iso);
  const now = new Date();
  const time = at.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayMs = 24 * 60 * 60 * 1000;
  let day: string;
  if (at.getTime() >= startOfToday) day = "Today";
  else if (at.getTime() >= startOfToday - dayMs) day = "Yesterday";
  else if (at.getTime() >= startOfToday - 6 * dayMs) day = at.toLocaleDateString(undefined, { weekday: "long" });
  else
    day = at.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(at.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
    });

  return (
    <>
      <span className="font-semibold">{day}</span> {time}
    </>
  );
}
