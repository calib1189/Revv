"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** A copy rendered this recently is fresh enough to leave alone. */
export const FRESH_MS = 15_000;

export function needsRefresh(renderedAt: number, now: number): boolean {
  return now - renderedAt > FRESH_MS;
}

/** For screens whose content changes without you doing anything (new
 * notifications, messages, friend requests). The copy kept from your last
 * visit, or preloaded at launch, shows at once; if it's older than a few
 * seconds a fresh one replaces it in the background. */
export function RefreshOnVisit({ renderedAt }: { renderedAt: number }) {
  const router = useRouter();
  useEffect(() => {
    if (needsRefresh(renderedAt, Date.now())) router.refresh();
  }, [renderedAt, router]);
  return null;
}
