"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { isAnnouncementBlockedPath } from "@/lib/announcements";
import { INVITE_CHALLENGE, INVITE_CHALLENGE_PATH } from "@/lib/promo/invite-challenge";
import { REFERRAL_POINTS } from "@/lib/invites/rewards";
import { markInviteChallengeSeenAction } from "@/features/promo/invite-challenge-actions";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ShareIcon } from "@/components/ui/icons";

/** The one-time invite-challenge pop-up, the next time someone opens the
 * app while it runs. Share sends their invite link straight from here.
 * Marked seen as soon as it shows, so closing the app instead of a
 * button doesn't bring it back. */
export function InviteChallengePromo({ url, username, lastDay }: { url: string; username: string; lastDay: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (shown.current || isAnnouncementBlockedPath(pathname) || pathname.startsWith(INVITE_CHALLENGE_PATH)) return;
    const t = setTimeout(() => {
      shown.current = true;
      setOpen(true);
      void markInviteChallengeSeenAction();
    }, 900);
    return () => clearTimeout(t);
  }, [pathname]);

  async function share() {
    const text = `Join me on SORZA and get your ride rated out of 100. Sign up with my link, or enter @${username} as who invited you, and we both get ${REFERRAL_POINTS} Coins when you add your ride.`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        // Dismissed the share sheet.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // Nothing to copy to; the invite page has the link.
    }
  }

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Invite challenge">
      <div className="text-center">
        <p className="numeral text-[3.5rem] font-bold leading-none tracking-[-0.04em] text-accent">+{INVITE_CHALLENGE.points}</p>
        <h3 className="mt-2 text-balance text-[1.5rem] font-bold leading-tight tracking-[-0.025em]">
          Invite 1 friend, get {INVITE_CHALLENGE.points} Coins
        </h3>
        <p className="mt-2 text-[0.9375rem] leading-snug text-muted">
          Only until {lastDay}. It counts once they sign up with your link and add their car, and they get{" "}
          {REFERRAL_POINTS} Coins too.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-2">
        <Button onClick={share} className="h-12 w-full gap-2 text-[1rem] font-semibold">
          <ShareIcon className="h-4.5 w-4.5" />
          {copied ? "Link copied" : "Share my invite link"}
        </Button>
        <Link
          href={INVITE_CHALLENGE_PATH}
          onClick={() => setOpen(false)}
          className="pressable flex h-11 w-full items-center justify-center rounded-full text-[0.9375rem] font-medium text-muted"
        >
          See the details
        </Link>
      </div>
    </Sheet>
  );
}
