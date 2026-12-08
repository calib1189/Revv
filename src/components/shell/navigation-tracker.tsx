"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { noteInAppNavigation } from "@/lib/navigation/back";

/** Notes the first in-app page change, so a back button knows history
 * holds a page of this visit to go back to (lib/navigation/back.ts). */
export function NavigationTracker() {
  const pathname = usePathname();
  const first = useRef(pathname);
  useEffect(() => {
    if (pathname !== first.current) noteInAppNavigation();
  }, [pathname]);
  return null;
}
