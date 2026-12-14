"use client";

import { useEffect, useRef, useState } from "react";
import { preloadAllowedNow } from "@/lib/navigation/prefetch";
import { MediaImg } from "@/components/ui/media-img";

/** A battle car: its photo, with its battle video (lib/battles/battle-video)
 * playing over it, muted and looping, once it's on screen. The photo
 * stays underneath as the poster, so nothing jumps while the clip loads,
 * and the clip is only fetched while visible (Storage bills every byte),
 * never on Data Saver, and not for anyone who asked for reduced motion. */
export function BattleVideo({
  heroUrl,
  videoUrl,
  sizes,
  className = "h-full w-full object-cover",
}: {
  heroUrl: string | null;
  videoUrl: string | null;
  sizes: string;
  className?: string;
}) {
  const wrap = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  // mounted the first time it comes on screen, then kept (paused off screen)
  const [mounted, setMounted] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!videoUrl) return;
    // Not on Low Data Mode or a slow connection: the photo is enough.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = wrap.current;
    if (!preloadAllowedNow() || still || !el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        setOnScreen(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [videoUrl]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (onScreen) void v.play().catch(() => {});
    else v.pause();
  }, [onScreen, mounted]);

  return (
    <span ref={wrap} className="relative block h-full w-full">
      <MediaImg src={heroUrl} sizes={sizes} className={className} />
      {videoUrl && mounted && (
        <video
          ref={video}
          src={videoUrl}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden
          onPlaying={() => setPlaying(true)}
          className={`absolute inset-0 ${className} transition-opacity duration-500 ${playing ? "opacity-100" : "opacity-0"}`}
        />
      )}
    </span>
  );
}
