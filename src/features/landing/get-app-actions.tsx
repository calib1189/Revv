"use client";

import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";
import { useIsNative } from "@/lib/native/use-is-native";
import { StoreBadges } from "@/features/landing/store-badges";

/**
 * The landing page's calls to action. On the website the App Store and
 * Google Play badges are the main action, with web sign-up kept as the
 * secondary one (Log in lives in the header). Inside
 * the iPhone app (which loads this same site) nobody needs telling to
 * download it, so it falls back to plain sign-up and log-in.
 *
 * Until the platform is known the row is held invisible at full size,
 * so the app never shows a download button for a frame and the page
 * doesn't shift when the real buttons appear.
 */
export function GetAppActions({ showLogin = true }: { showLogin?: boolean }) {
  const isNative = useIsNative();

  if (isNative) {
    return (
      <div className="flex flex-wrap gap-3">
        <Link href="/signup" className={buttonClassName("primary", "h-12 px-7 text-base font-semibold")}>
          Get started
        </Link>
        {showLogin && (
          <Link href="/login" className={buttonClassName("secondary", "h-12 px-7 text-base font-semibold")}>
            Log in
          </Link>
        )}
      </div>
    );
  }

  // `showLogin` only applies in the app, which has no signed-out header.
  // Read only once the shell is known (after mount), so the server and
  // the first client render agree on the order.
  const platform =
    isNative === null ? "other" : /iPhone|iPad|iPod/.test(navigator.userAgent) ? "ios" : /Android/i.test(navigator.userAgent) ? "android" : "other";

  return (
    <div className={`flex flex-col gap-4 ${isNative === null ? "invisible" : ""}`}>
      {/* Just the two badges: the header already carries Log in, and a
          third button here wrapped onto its own line on a phone. */}
      <StoreBadges platform={platform} height={46} />
      <p className="text-sm text-muted">
        On a computer?{" "}
        <Link href="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
          Use SORZA on the web
        </Link>
      </p>
    </div>
  );
}
