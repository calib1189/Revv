"use client";

import { useEffect } from "react";
import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE } from "@/lib/invites/tiers";
import { SOURCE_COOKIE, SOURCE_COOKIE_MAX_AGE, firstTouchSource } from "@/lib/analytics/signup-source";
import { isAndroidApp } from "@/lib/native/android-app";

/** Any SORZA link can carry `?ref=username` (shared builds and scores do),
 * so every share works like an invite link: whoever opens it is
 * remembered as invited by that member until they sign up. The welcome
 * screen credits it (features/invites/inviter-section.tsx). */
export function CaptureInviteRef() {
  useEffect(() => {
    rememberSource();
    const ref = new URLSearchParams(window.location.search).get("ref")?.trim().replace(/^@+/, "").toLowerCase();
    if (!ref || !/^[a-z0-9_]{3,24}$/.test(ref)) return;
    document.cookie = `${INVITE_COOKIE}=${encodeURIComponent(ref)}; max-age=${INVITE_COOKIE_MAX_AGE}; path=/; samesite=lax`;
  }, []);
  return null;
}

/** First touch only: a visitor's source is set once and kept until they
 * sign up, when the welcome screen records it (app/welcome/page.tsx). */
function rememberSource() {
  if (document.cookie.split("; ").some((c) => c.startsWith(`${SOURCE_COOKIE}=`))) return;
  import("@capacitor/core")
    .then(({ Capacitor }) => (isAndroidApp() ? "android" : Capacitor.isNativePlatform() ? "ios" : "web"))
    .catch(() => "web" as const)
    .then((shell) => {
      const source = firstTouchSource({
        search: window.location.search,
        pathname: window.location.pathname,
        referrer: document.referrer,
        ownHost: window.location.hostname,
        shell,
      });
      if (!source) return;
      document.cookie = `${SOURCE_COOKIE}=${encodeURIComponent(source)}; max-age=${SOURCE_COOKIE_MAX_AGE}; path=/; samesite=lax`;
    });
}
