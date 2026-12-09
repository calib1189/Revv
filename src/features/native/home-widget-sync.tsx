"use client";

import { useEffect } from "react";
import { syncHomeWidget } from "@/lib/native/home-widget";

/** Keeps the iPhone home screen widget on the right car: on open, on
 * sign in or out, and when the app comes back to the front. Renders
 * nothing. */
export function HomeWidgetSync({ signedIn }: { signedIn: boolean }) {
  useEffect(() => {
    syncHomeWidget(signedIn, true);
    const onVisible = () => {
      if (document.visibilityState === "visible") syncHomeWidget(signedIn);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [signedIn]);
  return null;
}
