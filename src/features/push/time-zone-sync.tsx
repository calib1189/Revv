"use client";

import { useEffect } from "react";
import { saveTimeZoneAction } from "@/features/push/push-actions";
import { createClient } from "@/lib/supabase/client";

const STORAGE_KEY = "sorza-time-zone";

/** Saves the device's time zone for notification timing, once per
 * account, and again only if it changes (travel). Remembered per account:
 * one key for the whole device meant a second account signed in on the
 * same phone (or switched to) never had its zone saved. Renders nothing. */
export function TimeZoneSync() {
  useEffect(() => {
    let zone: string;
    try {
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      return;
    }
    if (!zone) return;
    let cancelled = false;
    void (async () => {
      // Read from this browser's own session: no network.
      const { data } = await createClient()
        .auth.getSession()
        .catch(() => ({ data: { session: null } }));
      const userId = data.session?.user.id;
      if (!userId || cancelled) return;
      const key = `${STORAGE_KEY}:${userId}`;
      try {
        if (window.localStorage.getItem(key) === zone) return;
      } catch {
        // Storage unavailable: just save it.
      }
      const saved = await saveTimeZoneAction(zone).catch(() => false);
      if (!saved) return;
      try {
        window.localStorage.setItem(key, zone);
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return null;
}
