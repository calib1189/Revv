"use client";

import { useState } from "react";
import { SITE_URL } from "@/lib/site-url";

/** "Share profile", Instagram's partner to "Edit profile". The link
 * carries ?ref= (features/invites/capture-invite-ref), so it works as the
 * owner's invite link too. Native share sheet where there is one, else
 * the link is copied. */
export function ProfileShareButton({ username, className = "" }: { username: string; className?: string }) {
  const [label, setLabel] = useState("Share profile");

  async function share() {
    const url = `${SITE_URL}/u/${encodeURIComponent(username)}?ref=${encodeURIComponent(username)}`;
    const text = `Check out my garage on SORZA`;
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        // Dismissed the share sheet: not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setLabel("Link copied");
    } catch {
      setLabel("Couldn't copy");
    }
    setTimeout(() => setLabel("Share profile"), 1500);
  }

  return (
    <button type="button" onClick={() => void share()} className={className}>
      {label}
    </button>
  );
}
