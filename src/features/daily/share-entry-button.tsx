"use client";

import { useState } from "react";
import { ShareIcon } from "@/components/ui/icons";
import { SITE_URL } from "@/lib/site-url";
import { entryVotePath } from "@/lib/daily/pending-vote";

/** Shares an entry's vote link (daily/entry/[id], which posts as a card
 * with the car and the prize). The entrant's own link carries their
 * ?ref=, so everyone who signs up through it counts as their invite. */
export function ShareEntryButton({
  entryId,
  refUsername,
  text,
  label = "Share",
  primary = false,
  className = "",
}: {
  entryId: string;
  refUsername: string | null;
  text: string;
  label?: string;
  primary?: boolean;
  className?: string;
}) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function share() {
    const url = `${SITE_URL}${entryVotePath(entryId, refUsername)}`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        // Dismissed the share sheet; not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 1800);
  }

  return (
    <button
      type="button"
      onClick={share}
      className={`pressable flex items-center justify-center gap-2 rounded-full font-semibold ${
        primary ? "h-12 w-full bg-accent text-[0.9375rem] text-accent-foreground" : "h-10 bg-foreground/[0.1] px-4 text-[0.875rem]"
      } ${className}`}
    >
      <ShareIcon className="h-4 w-4" />
      {status === "copied" ? "Link copied" : status === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
