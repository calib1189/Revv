"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toggleFollowAction } from "@/features/profile/actions";
import { Button } from "@/components/ui/button";

export function FollowButton({
  followeeId,
  followeeUsername,
  initialIsFollowing,
  className = "px-4 py-1.5 text-sm",
  followLabel = "Follow",
  refreshOnChange = false,
}: {
  followeeId: string;
  followeeUsername: string;
  initialIsFollowing: boolean;
  className?: string;
  /** "Follow back" where they already follow you. */
  followLabel?: string;
  /** Re-render the page once it's saved, for a follower count beside the
   * button (the profile page). */
  refreshOnChange?: boolean;
}) {
  const [following, setFollowing] = useState(initialIsFollowing);
  const [, startTransition] = useTransition();
  const router = useRouter();

  function handleClick() {
    const was = following;
    setFollowing(!was);
    startTransition(async () => {
      try {
        await toggleFollowAction(followeeId, followeeUsername, was);
        if (refreshOnChange) router.refresh();
      } catch {
        setFollowing(was);
      }
    });
  }

  return (
    <Button
      type="button"
      variant={following ? "secondary" : "primary"}
      className={className}
      onClick={handleClick}
    >
      {following ? "Following" : followLabel}
    </Button>
  );
}
