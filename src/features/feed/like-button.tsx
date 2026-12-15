"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toggleLikeAction } from "@/features/feed/actions";
import { HeartIcon } from "@/components/ui/icons";
import { formatCompactNumber } from "@/lib/format/compact-number";

export function LikeButton({
  postId,
  initialLiked,
  initialCount,
  isAuthenticated,
  iconClassName = "h-5 w-5",
}: {
  postId: string;
  initialLiked: boolean;
  initialCount: number;
  isAuthenticated: boolean;
  iconClassName?: string;
}) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [beat, setBeat] = useState(0);
  const [, startTransition] = useTransition();

  if (!isAuthenticated) {
    return (
      <Link
        href="/login"
        aria-label="Log in to like"
        className="pressable -m-2 flex min-h-11 items-center gap-1.5 p-2 text-[0.9375rem] font-semibold text-foreground"
      >
        <HeartIcon className={iconClassName} />
        {count > 0 && <span className="numeral">{formatCompactNumber(count)}</span>}
      </Link>
    );
  }

  function handleClick() {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setCount((c) => c + (wasLiked ? -1 : 1));
    if (!wasLiked) setBeat((n) => n + 1);

    startTransition(async () => {
      try {
        await toggleLikeAction(postId, wasLiked);
      } catch {
        setLiked(wasLiked);
        setCount((c) => c + (wasLiked ? 1 : -1));
      }
    });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      className={`pressable -m-2 flex min-h-11 items-center gap-1.5 p-2 text-[0.9375rem] font-semibold transition-colors duration-150 ${
        liked ? "text-accent" : "text-foreground"
      }`}
    >
      <HeartIcon key={beat} className={`${iconClassName} ${liked && beat > 0 ? "animate-like-beat" : ""}`} filled={liked} />
      {count > 0 && <span className="numeral text-foreground">{formatCompactNumber(count)}</span>}
    </button>
  );
}
