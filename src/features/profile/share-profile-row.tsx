"use client";

import { useState } from "react";
import { SITE_URL } from "@/lib/site-url";
import { GroupedButtonRow, RowIcon } from "@/components/ui/grouped-list";
import { ShareIcon } from "@/components/ui/icons";

/** Settings' "Share profile" row. The link carries ?ref=
 * (features/invites/capture-invite-ref), so it works as the owner's
 * invite link too. Native share sheet where there is one, else the link
 * is copied. */
export function ShareProfileRow({ username }: { username: string }) {
  const [detail, setDetail] = useState("Send your profile to anyone");

  async function share() {
    const url = `${SITE_URL}/u/${encodeURIComponent(username)}?ref=${encodeURIComponent(username)}`;
    if (navigator.share) {
      try {
        await navigator.share({ text: "Check out my garage on SORZA", url });
      } catch {
        // Dismissed the share sheet: not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setDetail("Link copied");
    } catch {
      setDetail("Couldn't copy the link");
    }
    setTimeout(() => setDetail("Send your profile to anyone"), 1800);
  }

  return (
    <GroupedButtonRow
      label="Share profile"
      detail={detail}
      icon={
        <RowIcon color="#0a84ff">
          <ShareIcon />
        </RowIcon>
      }
      onClick={() => void share()}
    />
  );
}
