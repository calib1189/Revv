"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAnnouncementBlockedPath } from "@/lib/announcements";
import { SHARE_BONUS, SHARE_BONUS_PATH } from "@/lib/promo/share-bonus";
import { markShareBonusSeenAction } from "@/features/promo/share-bonus-actions";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const PLATFORMS = ["TikTok", "Instagram", "YouTube", "X", "Facebook", "Snapchat"];

/** The one-time Share SORZA pop-up, the next time someone opens the app
 * while the offer runs. Marked seen as soon as it shows, so closing the
 * app instead of a button doesn't bring it back. */
export function ShareBonusPromo() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current || isAnnouncementBlockedPath(pathname) || pathname.startsWith(SHARE_BONUS_PATH)) return;
    const t = setTimeout(() => {
      shown.current = true;
      setOpen(true);
      void markShareBonusSeenAction();
    }, 900);
    return () => clearTimeout(t);
  }, [pathname]);

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Share SORZA, get SORZA Coins">
      <div className="text-center">
        <p className="numeral text-[3.5rem] font-bold leading-none tracking-[-0.04em] text-accent">+{SHARE_BONUS.points}</p>
        <h3 className="mt-2 text-balance text-[1.5rem] font-bold leading-tight tracking-[-0.025em]">
          SORZA Coins for posting about us on your socials
        </h3>
        <p className="mt-2 text-[0.9375rem] leading-snug text-muted">
          Post your score, a battle or a video, send us a screenshot, and we&apos;ll add the Coins once we check it.
        </p>
      </div>

      <ul className="mt-5 flex flex-wrap justify-center gap-2">
        {PLATFORMS.map((name) => (
          <li key={name} className="rounded-full glass-inset px-3 py-1.5 text-[0.8125rem] font-medium">
            {name}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-col gap-2">
        <Link
          href={SHARE_BONUS_PATH}
          onClick={() => setOpen(false)}
          className="pressable flex h-12 w-full items-center justify-center rounded-full bg-accent text-[1rem] font-semibold text-accent-foreground"
        >
          Send my proof
        </Link>
        <Button variant="ghost" onClick={() => setOpen(false)} className="h-11 w-full text-[0.9375rem] text-muted">
          I&apos;ll post first
        </Button>
      </div>
      <p className="mt-1 text-center text-[0.8125rem] leading-snug text-muted">
        Come back anytime from Today in your Pulse, or the Store.
      </p>
    </Sheet>
  );
}
