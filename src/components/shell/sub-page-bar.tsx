"use client";

import { useEffect, useState } from "react";
import { BackButton } from "@/components/ui/back-button";
import { parentPathFor } from "@/lib/navigation/back";

/** The bar over every sub-page (a car, a profile, a crew, a battle):
 * a way back, and, once the page's own large title has scrolled away,
 * that title small in the middle, the way iOS navigation bars do. */
export function SubPageBar({ pathname }: { pathname: string }) {
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    let observer: IntersectionObserver | null = null;
    function watch(): boolean {
      const heading = document.querySelector<HTMLElement>("main h1");
      const text = heading?.textContent?.trim();
      if (!heading || !text) return false;
      observer = new IntersectionObserver(
        ([entry]) => setTitle(entry.isIntersecting ? null : text),
        // Counted as gone once it slides under the bar itself.
        { rootMargin: "-64px 0px 0px 0px" },
      );
      observer.observe(heading);
      return true;
    }
    if (watch()) return () => observer?.disconnect();
    // The page streams in after the bar: wait for its title to arrive.
    const mutations = new MutationObserver(() => {
      if (watch()) mutations.disconnect();
    });
    mutations.observe(document.body, { childList: true, subtree: true });
    const giveUp = window.setTimeout(() => mutations.disconnect(), 10_000);
    return () => {
      mutations.disconnect();
      window.clearTimeout(giveUp);
      observer?.disconnect();
    };
  }, [pathname]);

  return (
    <header
      data-subbar=""
      className="glass-raised sticky top-0 z-[15] isolate rounded-none border-x-0 border-t-0 pt-[env(safe-area-inset-top)]"
    >
      <div data-subbar-row="" className="relative mx-auto flex h-14 max-w-5xl items-center px-2 sm:px-4">
        <BackButton fallbackHref={parentPathFor(pathname)} className="relative z-[1] text-foreground" />
        <span
          aria-hidden={title === null}
          className={`pointer-events-none absolute inset-x-16 truncate text-center text-[1.0625rem] font-semibold text-foreground transition-[opacity,transform] duration-200 ease-[var(--ease-ios)] ${
            title ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"
          }`}
        >
          {title}
        </span>
      </div>
    </header>
  );
}
