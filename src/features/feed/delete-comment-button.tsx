"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteCommentAction } from "@/features/feed/actions";

export function DeleteCommentButton({
  commentId,
  postId,
  onDeleted,
}: {
  commentId: string;
  postId: string;
  /** The feed's comment sheet holds its own imperatively-fetched copy of
   * the list and reloads it here. Without one (the post page, whose
   * comments are drawn by the server) the page refreshes itself. */
  onDeleted?: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function handleClick() {
    setFailed(false);
    startTransition(async () => {
      // A failure used to throw out of the transition, taking the whole
      // feed (or post page) down to its error screen over one comment.
      const result = await deleteCommentAction(commentId, postId).catch(() => ({ error: "failed" }));
      if (result.error) {
        setFailed(true);
        return;
      }
      if (onDeleted) onDeleted();
      else router.refresh();
    });
  }

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={handleClick}
      className={`-my-2 py-2 font-semibold hover:text-danger disabled:opacity-60 ${failed ? "text-danger" : "text-muted"}`}
    >
      {isPending ? "Deleting…" : failed ? "Couldn't delete" : "Delete"}
    </button>
  );
}
