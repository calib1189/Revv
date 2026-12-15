"use client";

import { useEffect, useState, useTransition } from "react";
import { markAllNotificationsReadAction } from "@/features/notifications/actions";

/** Opening Activity marks everything read (the badge clears), the way
 * every social app does. "Mark all read" only appears if that failed, as
 * the way to try again. */
export function MarkAllReadButton() {
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    markAllNotificationsReadAction()
      .then((ok) => {
        if (!ok && !cancelled) setFailed(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!failed) return null;

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() =>
        startTransition(async () => {
          const ok = await markAllNotificationsReadAction().catch(() => false);
          setFailed(!ok);
        })
      }
      className="-mr-2 flex h-11 items-center px-2 text-[0.9375rem] font-medium text-accent disabled:opacity-60"
    >
      {isPending ? "Marking…" : "Mark all read"}
    </button>
  );
}

/** The unread dot on an Activity row. It keeps showing for this visit
 * after the page marks everything read and refreshes, so you can still
 * see what was new. */
export function UnreadDot({ unread }: { unread: boolean }) {
  const [shown] = useState(unread);
  if (!shown) return null;
  return <span aria-label="Unread" className="h-2 w-2 flex-shrink-0 rounded-full bg-accent" />;
}
