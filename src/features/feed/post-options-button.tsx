"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PostContextMenu } from "@/features/feed/post-context-menu";
import { MoreIcon } from "@/components/ui/icons";

/** The "..." on a post's own page: the same sheet the feed opens on a
 * long press (share, copy link, edit caption, delete, report, block). */
export function PostOptionsButton({
  postId,
  authorId,
  authorUsername,
  caption,
  isOwnPost,
  canReport,
}: {
  postId: string;
  authorId: string;
  authorUsername: string;
  caption: string | null;
  isOwnPost: boolean;
  canReport: boolean;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Post options"
        className="pressable -mr-2 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-muted hover:text-foreground"
      >
        <MoreIcon className="h-5 w-5" />
      </button>
      <PostContextMenu
        open={open}
        onClose={() => setOpen(false)}
        postId={postId}
        authorId={authorId}
        authorUsername={authorUsername}
        caption={caption}
        onCaptionUpdated={() => router.refresh()}
        onBlocked={() => router.push("/feed")}
        isOwnPost={isOwnPost}
        canReport={canReport}
        showMuteToggle={false}
        isMuted={false}
        onToggleMute={() => {}}
      />
    </>
  );
}
