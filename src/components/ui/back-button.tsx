"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BackIcon } from "@/components/ui/icons";
import { canGoBackInApp } from "@/lib/navigation/back";
import { SWIPE_BACK_FALLBACK_ATTR } from "@/lib/native/swipe-back";

/** A back chevron that behaves like an app's: back to the page you came
 * from when there is one in this visit, otherwise to `fallbackHref`
 * (the page's parent), never out of the app. */
export function BackButton({
  fallbackHref,
  className = "",
  label = "Back",
}: {
  fallbackHref: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  return (
    <Link
      href={fallbackHref}
      aria-label={label}
      // Where the app's swipe-back goes when there's no earlier page.
      {...{ [SWIPE_BACK_FALLBACK_ATTR]: "" }}
      onClick={(e) => {
        if (!canGoBackInApp()) return;
        e.preventDefault();
        router.back();
      }}
      className={`pressable flex h-11 w-11 items-center justify-center rounded-full ${className}`}
    >
      <BackIcon className="h-6 w-6" strokeWidth={2} />
    </Link>
  );
}
