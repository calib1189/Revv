"use client";

import { useState, useTransition } from "react";
import { toggleLikeAction } from "@/features/feed/actions";
import { likedThisVisit, noteLiked, reconcileToggle } from "@/features/feed/feed-session";

/** The like-toggle logic LikeButton owns internally, lifted out so
 * SwipeSlide can share one source of truth between the visible like
 * button and double-tap-to-like on the video — both need to drive the
 * same optimistic liked/count state, not two independent copies of it. */
export function usePostLike(postId: string, initialLiked: boolean, initialCount: number) {
  // Starts from what you did this visit: a card remounted from an older
  // render (the cached feed you came back to) would otherwise show a like
  // you just gave as not given, and tapping it would "like" it again.
  const [start] = useState(() => reconcileToggle(initialLiked, initialCount, likedThisVisit(postId)));
  const [liked, setLiked] = useState(start.on);
  const [count, setCount] = useState(start.count);
  const [, startTransition] = useTransition();

  function toggle() {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setCount((c) => c + (wasLiked ? -1 : 1));
    noteLiked(postId, !wasLiked);

    startTransition(async () => {
      try {
        await toggleLikeAction(postId, wasLiked);
      } catch {
        noteLiked(postId, wasLiked);
        setLiked(wasLiked);
        setCount((c) => c + (wasLiked ? 1 : -1));
      }
    });
  }

  /** Double-tap-to-like only ever likes, matching platform convention —
   * tapping a post you've already liked doesn't unlike it. */
  function like() {
    if (!liked) toggle();
  }

  return { liked, count, toggle, like };
}
