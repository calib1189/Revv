"use client";

import { CrewTag } from "@/features/crews/crew-look";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, useSyncExternalStore } from "react";
import { useDwellPrefetch, usePreloadAllowed } from "@/lib/navigation/prefetch";
import Link from "next/link";
import { SaveButton } from "@/features/feed/save-button";
import { PostContextMenu } from "@/features/feed/post-context-menu";
import { FollowBadge } from "@/features/feed/follow-badge";
import { CommentSheet } from "@/features/feed/comment-sheet";
import { Avatar } from "@/features/feed/avatar";
import { RankFrame } from "@/features/garage/rank-frame";
import { StoryRing } from "@/features/stories/story-ring";
import { CaptionText } from "@/features/feed/caption-text";
import { recordViewAction, recordViewCompletionAction, recordShareAction } from "@/features/feed/actions";
import { usePostLike } from "@/features/feed/use-post-like";
import { useDoubleTap } from "@/features/feed/use-double-tap";
import { useLongPress } from "@/features/feed/use-long-press";
import { useSoundSegment } from "@/features/feed/use-sound-segment";
import {
  ChatBubbleIcon,
  ChevronRightIcon,
  EyeIcon,
  HeartIcon,
  MusicIcon,
  PlayIcon,
  ShareArrowIcon,
  VolumeIcon,
  WheelIcon,
} from "@/components/ui/icons";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { RANK_LABELS, RANK_TEXT_COLORS, rankForScore } from "@/lib/rating/rank";
import { formatScore } from "@/lib/rating/share-text";
import { MediaImg } from "@/components/ui/media-img";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { relativeTime } from "@/lib/format/relative-time";
import { SITE_URL } from "@/lib/site-url";
import { getDevicePreferences } from "@/lib/device-preferences";
import { isAutoplayBlocked, isFeedMuted, onNextGesture, setFeedMuted, useFeedMuted } from "@/features/feed/feed-sound";
import type { PostCardData } from "@/features/feed/post-card";
import { videoFillsScreen } from "@/features/feed/video-fit";
import { FEED_ANCHOR_ATTR } from "@/features/feed/feed-session";

/** The shadow every white control on the video carries, so it stays
 * legible over a bright frame without a box behind it. */
/** Feed photos are drawn edge to edge. */
export const FEED_IMAGE_SIZES = "100vw";
const ON_VIDEO_SHADOW = "[filter:drop-shadow(0_1px_3px_rgb(0_0_0/0.5))]";
/** Every control in the action rail: the icon in a 44px column, its
 * count underneath. */
const RAIL_ITEM = `pressable flex w-12 flex-col items-center gap-[3px] text-white ${ON_VIDEO_SHADOW}`;
const RAIL_COUNT = "numeral text-[0.75rem] font-semibold leading-none tracking-[-0.01em] text-white/95";

/** The feed scrolls inside its own container, and an observer rooted at
 * the viewport sees everything clipped by it as hidden, whatever its
 * rootMargin: a "load before it's on screen" margin has to be measured
 * against the container itself. */
function scrollParent(el: HTMLElement): HTMLElement | null {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const y = getComputedStyle(p).overflowY;
    if (y === "auto" || y === "scroll") return p;
  }
  return null;
}

/** Set once the first on-screen feed video starts playing: the cue for
 * the videos next to it to start buffering. */
let feedVideoStarted = false;
const feedVideoStartedListeners = new Set<() => void>();
function subscribeFeedVideoStarted(listener: () => void) {
  feedVideoStartedListeners.add(listener);
  return () => {
    feedVideoStartedListeners.delete(listener);
  };
}
function markFeedVideoStarted() {
  if (feedVideoStarted) return;
  feedVideoStarted = true;
  for (const listener of feedVideoStartedListeners) listener();
}

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${(total % 60).toString().padStart(2, "0")}`;
}

function ShareAction({ postId }: { postId: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function handleShare() {
    const url = `${SITE_URL}/p/${postId}`;
    if (navigator.share) {
      try {
        await navigator.share({ url });
        // Only a completed share (not a dismissed sheet) counts as a real
        // signal for the feed ranking algorithm.
        recordShareAction(postId);
      } catch {
        // Dismissed — not an error, and not a share.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setStatus("copied");
      recordShareAction(postId);
    } catch {
      // Clipboard access can be denied even when navigator.clipboard
      // exists — silently doing nothing would leave someone tapping Share
      // with no way to know it didn't work.
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 1600);
  }

  return (
    <RailAction
      onClick={handleShare}
      label="Share"
      caption={status === "copied" ? "Copied" : status === "failed" ? "Failed" : "Share"}
    >
      <ShareArrowIcon className="h-[27px] w-[27px]" />
    </RailAction>
  );
}

/** One control in the action rail: the icon, and its count (or name)
 * underneath — the column every short-video app has taught people to
 * read. */
function RailAction({
  onClick,
  href,
  label,
  caption,
  pressed,
  children,
}: {
  onClick?: () => void;
  href?: string;
  label: string;
  caption?: string | null;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  const inner = (
    <>
      <span className="flex h-11 w-11 items-center justify-center">{children}</span>
      {caption && <span className={RAIL_COUNT}>{caption}</span>}
    </>
  );
  const className = RAIL_ITEM;
  if (href) {
    return (
      <Link href={href} aria-label={label} className={className}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={pressed} className={className}>
      {inner}
    </button>
  );
}

/** The like button's own moment: the heart fills red with a quick beat
 * and a ring that bursts out from it. Keyed so every new like replays it;
 * un-liking just empties the heart without fanfare. */
function LikeAction({
  liked,
  count,
  onToggle,
  isAuthenticated,
  burstKey,
}: {
  liked: boolean;
  count: number;
  onToggle: () => void;
  isAuthenticated: boolean;
  burstKey: number;
}) {
  const heart = (
    <span className="relative flex h-11 w-11 items-center justify-center">
      {liked && burstKey > 0 && (
        <span
          key={`ring-${burstKey}`}
          aria-hidden
          className="animate-like-ring absolute inset-0 rounded-full border-2 border-accent"
        />
      )}
      <HeartIcon
        key={`heart-${burstKey}`}
        filled
        className={`h-[30px] w-[30px] transition-colors duration-150 ${liked ? "animate-like-beat text-accent" : "text-white"}`}
      />
    </span>
  );
  const caption = count > 0 ? formatCompactNumber(count) : null;
  const className = RAIL_ITEM;

  if (!isAuthenticated) {
    return (
      <Link href="/login" aria-label="Log in to like" className={className}>
        {heart}
        {caption && <span className={RAIL_COUNT}>{caption}</span>}
      </Link>
    );
  }
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={liked}
      aria-label={liked ? "Unlike" : "Like"}
      className={className}
    >
      {heart}
      {caption && <span className="numeral text-[0.6875rem] font-semibold leading-none">{caption}</span>}
    </button>
  );
}

/** The record at the bottom of the rail: the poster's profile picture as
 * the label, turning while the post plays. A sound from the library opens
 * that sound; a video playing its own audio (its original sound) opens
 * the poster's profile. */
function SoundDisc({ sound, avatarUrl, username, postId, spinning }: {
  sound: { id: string; title: string } | null;
  avatarUrl: string | null;
  username: string;
  postId: string;
  spinning: boolean;
}) {
  return (
    <Link
      href={sound ? `/sounds/${sound.id}` : `/u/${username}?from=${postId}`}
      aria-label={sound ? `Sound: ${sound.title}` : `Original sound by @${username}`}
      className={`pressable mt-1.5 flex h-10 w-10 items-center justify-center rounded-full ring-1 ring-white/10 ${ON_VIDEO_SHADOW} animate-disc-spin`}
      style={{
        animationPlayState: spinning ? "running" : "paused",
        // A record: fine grooves, and a soft highlight across them.
        background:
          "conic-gradient(from 30deg, rgb(255 255 255 / 0.10), transparent 18%, transparent 50%, rgb(255 255 255 / 0.08) 62%, transparent 80%), repeating-radial-gradient(circle, #19191b 0 1.5px, #242427 1.5px 3px)",
      }}
    >
      <Avatar username={username} avatarUrl={avatarUrl} className="h-[26px] w-[26px] text-[0.625rem] ring-2 ring-black/60" />
    </Link>
  );
}

// A looping video never fires `ended`, so "watched all the way through"
// is detected via how far into the clip playback has gotten. 0.9 rather
// than 1.0 tolerates a video whose last frames never get a `timeupdate`
// tick before looping.
const COMPLETION_THRESHOLD = 0.9;

interface FloatingHeart {
  id: number;
  x: number;
  y: number;
  tilt: number;
}

/** Hearts that land wherever the double-tap did, each at its own slight
 * angle, then float up and fade — the TikTok gesture, including tapping
 * a few in a row. */
function useFloatingHearts() {
  const [hearts, setHearts] = useState<FloatingHeart[]>([]);
  const nextId = useRef(1);
  function spawn(x: number, y: number) {
    const id = nextId.current++;
    const tilt = Math.round(Math.random() * 40 - 20);
    setHearts((h) => [...h, { id, x, y, tilt }]);
    setTimeout(() => setHearts((h) => h.filter((heart) => heart.id !== id)), 1000);
  }
  const layer = (
    <>
      {hearts.map((h) => (
        <HeartIcon
          key={h.id}
          filled
          aria-hidden
          className="animate-heart-float pointer-events-none absolute h-24 w-24 text-accent drop-shadow-[0_4px_18px_rgb(0_0_0/0.45)]"
          style={{ left: h.x, top: h.y, "--heart-tilt": `${h.tilt}deg` } as React.CSSProperties}
        />
      ))}
    </>
  );
  return { spawn, layer };
}

export interface VideoMediaHandle {
  toggleMute: () => void;
  resumeAfterMenuClose: () => void;
}

function fillsFeedScreen(video: HTMLVideoElement, container: HTMLElement | null): boolean {
  if (!container || !video.videoWidth || !video.videoHeight || !container.clientHeight) return false;
  return videoFillsScreen(video.videoWidth / video.videoHeight, container.clientWidth / container.clientHeight);
}

const VideoMedia = forwardRef<VideoMediaHandle, {
  url: string;
  /** False until this slide has scrolled near the viewport — until then
   * `src` isn't set at all, so no request goes out (Supabase Storage
   * egress). */
  shouldLoad: boolean;
  postId: string;
  /** Skips completion tracking for a logged-out viewer. */
  trackCompletion: boolean;
  onDoubleTapLike: () => void;
  onLongPress: () => void;
  /** Mirrors `isMuted` up to the parent so PostContextMenu can label its
   * row — the mute itself lives here, since only this component holds
   * the video element and can flip `.muted` inside a real click. */
  onMutedChange: (muted: boolean) => void;
  onPlayingChange: (playing: boolean) => void;
}>(function VideoMedia(
  { url, shouldLoad, postId, trackCompletion, onDoubleTapLike, onLongPress, onMutedChange, onPlayingChange },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressFillRef = useRef<HTMLDivElement>(null);
  const scrubCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => scrubCleanupRef.current?.(), []);
  const lastTapRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPaused, setIsPausedState] = useState(false);
  // Mirrors isPaused for the listeners below: true only when the viewer
  // (or the autoplay setting) paused it, not when it was scrolled away.
  const pausedRef = useRef(false);
  const setIsPaused = (value: boolean) => {
    pausedRef.current = value;
    setIsPausedState(value);
  };
  const [fillsScreen, setFillsScreen] = useState(false);
  const [scrub, setScrub] = useState<{ time: number; duration: number } | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  // The next video buffers ahead, so a swipe lands on a frame that's
  // already playing — but only once the one on screen has started, so it
  // never competes for bandwidth with the video being watched.
  const anyVideoStarted = useSyncExternalStore(subscribeFeedVideoStarted, () => feedVideoStarted, () => false);
  // On a slow connection only the video on screen downloads: buffering
  // the next one would slow down the one being watched.
  const preloadAllowed = usePreloadAllowed();
  const preloadAhead = shouldLoad && (onScreen || (anyVideoStarted && preloadAllowed));
  const [buffering, setBuffering] = useState(false);
  const hasLoadedRef = useRef(false);
  const bufferTimerRef = useRef(0);
  const hasRecordedCompletion = useRef(false);
  const isIntersectingRef = useRef(false);
  const { spawn, layer: heartLayer } = useFloatingHearts();
  // Sound is on unless the viewer muted the feed (feed-sound.ts).
  const feedMuted = useFeedMuted();
  // The one case a video mutes itself: the browser refused to start sound
  // before the viewer had tapped anything (web, first video). It plays
  // muted until their next tap, then the sound comes back on its own.
  const [blocked, setBlocked] = useState(false);
  const blockedRef = useRef(false);
  const setBlockedBoth = (value: boolean) => {
    blockedRef.current = value;
    setBlocked(value);
  };
  const isMuted = feedMuted || blocked;

  useEffect(() => {
    const el = videoRef.current;
    if (el) el.muted = isMuted;
    onMutedChange(isMuted);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onMutedChange is the parent's setState
  }, [isMuted]);

  function unmute() {
    const el = videoRef.current;
    setFeedMuted(false);
    setBlockedBoth(false);
    if (!el) return;
    el.muted = false;
    // Inside a real tap, so audible playback is allowed.
    el.play().then(() => setIsPaused(false)).catch(() => {});
  }

  /** Plays this video if it's the one on screen. Muted only if the viewer
   * muted the feed, or the browser refused sound before any tap. */
  function markWaiting() {
    window.clearTimeout(bufferTimerRef.current);
    bufferTimerRef.current = window.setTimeout(() => setBuffering(true), 350);
  }
  function markReady() {
    window.clearTimeout(bufferTimerRef.current);
    setBuffering(false);
  }

  function startPlayback() {
    const el = videoRef.current;
    if (!el || !isIntersectingRef.current) return;
    // Settings > Playback: with autoplay off the video waits on its play
    // button for a tap.
    if (!getDevicePreferences().autoplayVideos) {
      setIsPaused(true);
      return;
    }
    // Not loaded yet: loadedmetadata (below) calls this again.
    if (!el.getAttribute("src")) return;
    el.muted = isFeedMuted() || blockedRef.current;
    if (el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) markWaiting();
    el.play()
      .then(() => setIsPaused(false))
      .catch((err: unknown) => {
        // Interrupted (scrolled away) or not ready: never a reason to mute.
        if (!isAutoplayBlocked(err) || el.muted) return;
        el.muted = true;
        setBlockedBoth(true);
        el.play()
          .then(() => setIsPaused(false))
          .catch(() => setIsPaused(true));
      });
  }

  // Blocked: the viewer's next tap anywhere else brings the sound back. A
  // tap on this video itself is handled by togglePlayPause.
  useEffect(() => {
    if (!blocked) return;
    return onNextGesture((e) => {
      if (containerRef.current?.contains(e.target as Node)) return;
      setBlockedBoth(false);
      const el = videoRef.current;
      if (el && !isFeedMuted() && isIntersectingRef.current) {
        el.muted = false;
        el.play().catch(() => {});
      }
    });
  }, [blocked]);

  useImperativeHandle(ref, () => ({
    toggleMute() {
      // Runs inside the menu row's own click handler, so starting audible
      // playback is allowed here even if the automatic attempt wasn't.
      if (isFeedMuted() || blockedRef.current) {
        unmute();
        return;
      }
      setFeedMuted(true);
    },
    resumeAfterMenuClose() {
      const el = videoRef.current;
      // Only if this slide is still the one on screen.
      if (!el || !isIntersectingRef.current) return;
      el.play().then(() => setIsPaused(false)).catch(() => {});
    },
  }));

  useEffect(() => {
    const el = videoRef.current;
    const container = containerRef.current;
    if (!el || !container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        isIntersectingRef.current = entry.isIntersecting && entry.intersectionRatio > 0.6;
        setOnScreen(isIntersectingRef.current);
        if (isIntersectingRef.current) startPlayback();
        else el.pause();
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(container);
    // The video often scrolls on screen before its source is set (media
    // loads lazily), so it also starts once that source has loaded.
    el.addEventListener("loadedmetadata", startPlayback);
    return () => {
      observer.disconnect();
      el.removeEventListener("loadedmetadata", startPlayback);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startPlayback reads only refs and module state
  }, []);

  // Back from the background (or the lock screen): iOS paused the video
  // on the way out and doesn't start it again, and nothing else tells
  // this slide to, so the post on screen sat on a frozen frame with no
  // play button. Resume it, unless the viewer had paused it themselves.
  useEffect(() => {
    function onVisibility() {
      if (document.visibilityState !== "visible" || pausedRef.current) return;
      const el = videoRef.current;
      if (el?.paused) startPlayback();
    }
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startPlayback reads only refs and module state
  }, []);

  // Scrolled well away: let go of the file. iPhones only decode a few
  // videos at once, and a feed that kept every video it passed loaded
  // got slower the further down it went.
  useEffect(() => {
    const el = videoRef.current;
    if (shouldLoad || !el || !hasLoadedRef.current) return;
    hasLoadedRef.current = false;
    el.pause();
    el.load(); // src is already gone; this drops the buffered data
    setBuffering(false);
    if (progressFillRef.current) progressFillRef.current.style.transform = "scaleX(0)";
  }, [shouldLoad]);

  // Waiting on data while it should be playing: show the loading line,
  // after a beat, so a quick hiccup doesn't flash it. A video that has
  // never had any data doesn't always fire "waiting", so startPlayback
  // calls markWaiting itself too.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    const waiting = markWaiting;
    const ready = markReady;
    const playing = () => {
      ready();
      if (isIntersectingRef.current) markFeedVideoStarted();
    };
    // Just given its file: if it's already the one on screen (a fast
    // swipe gets there first), start now rather than after the file's
    // header arrives, so the loading line shows while it fetches.
    const loadstart = () => {
      hasLoadedRef.current = true;
      startPlayback();
    };
    el.addEventListener("waiting", waiting);
    el.addEventListener("playing", playing);
    el.addEventListener("canplay", ready);
    el.addEventListener("pause", ready);
    el.addEventListener("emptied", ready);
    el.addEventListener("loadstart", loadstart);
    return () => {
      window.clearTimeout(bufferTimerRef.current);
      el.removeEventListener("waiting", waiting);
      el.removeEventListener("playing", playing);
      el.removeEventListener("canplay", ready);
      el.removeEventListener("pause", ready);
      el.removeEventListener("emptied", ready);
      el.removeEventListener("loadstart", loadstart);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- startPlayback reads only refs and module state
  }, []);

  // The progress line along the bottom. Driven from requestAnimationFrame
  // only while this video is actually playing — every slide in the feed
  // has one of these, and only one is ever on screen.
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    let raf = 0;
    function tick() {
      const bar = progressFillRef.current;
      if (bar && el!.duration && Number.isFinite(el!.duration)) {
        bar.style.transform = `scaleX(${el!.currentTime / el!.duration})`;
      }
      raf = requestAnimationFrame(tick);
    }
    function onPlay() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(tick);
      onPlayingChange(true);
    }
    function onPause() {
      cancelAnimationFrame(raf);
      onPlayingChange(false);
    }
    el.addEventListener("play", onPlay);
    el.addEventListener("pause", onPause);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("play", onPlay);
      el.removeEventListener("pause", onPause);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onPlayingChange is the parent's setState
  }, []);

  useEffect(() => {
    if (!trackCompletion) return;
    const el = videoRef.current;
    if (!el) return;

    function onTimeUpdate() {
      if (hasRecordedCompletion.current) return;
      if (!el!.duration || !Number.isFinite(el!.duration)) return;
      if (el!.currentTime / el!.duration >= COMPLETION_THRESHOLD) {
        hasRecordedCompletion.current = true;
        recordViewCompletionAction(postId);
      }
    }
    el.addEventListener("timeupdate", onTimeUpdate);
    return () => el.removeEventListener("timeupdate", onTimeUpdate);
  }, [postId, trackCompletion]);

  function togglePlayPause() {
    // The first tap on a video the browser started muted brings its sound
    // back instead of pausing it.
    if (blockedRef.current) {
      unmute();
      return;
    }
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
      setIsPaused(false);
    } else {
      el.pause();
      setIsPaused(true);
    }
  }

  const handleTap = useDoubleTap(togglePlayPause, () => {
    spawn(lastTapRef.current.x, lastTapRef.current.y);
    onDoubleTapLike();
  });

  const { firedRef: longPressFiredRef, handlers: longPressHandlers } = useLongPress(() => {
    videoRef.current?.pause();
    setIsPaused(true);
    onLongPress();
  });

  function handleClick(e: React.MouseEvent<HTMLDivElement>) {
    // The press that completed a long press also dispatches this click —
    // without this guard, opening the menu would toggle play underneath.
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    lastTapRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    handleTap();
  }

  function startScrub(e: React.PointerEvent<HTMLDivElement>) {
    const el = videoRef.current;
    if (!el || !el.duration || !Number.isFinite(el.duration)) return;
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const duration = el.duration;
    const wasPaused = el.paused;
    el.pause();

    function seekTo(clientX: number) {
      const fraction = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      el!.currentTime = fraction * duration;
      if (progressFillRef.current) progressFillRef.current.style.transform = `scaleX(${fraction})`;
      setScrub({ time: fraction * duration, duration });
    }
    seekTo(e.clientX);
    function move(ev: PointerEvent) {
      seekTo(ev.clientX);
    }
    function up() {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setScrub(null);
      if (!wasPaused) el!.play().catch(() => {});
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    // If the slide unmounts mid-scrub (the feed list is replaced), the
    // window listeners would otherwise outlive it.
    scrubCleanupRef.current = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }

  return (
    <div ref={containerRef} className="absolute inset-0" onClick={handleClick} {...longPressHandlers}>
      <video
        ref={videoRef}
        // #t=0.001 makes iPhones fetch and paint the first frame instead
        // of a black box while the slide is still waiting to play.
        src={shouldLoad ? `${url}#t=0.001` : undefined}
        loop
        muted={isMuted}
        playsInline
        preload={preloadAhead ? "auto" : "metadata"}
        onLoadedMetadata={(e) => setFillsScreen(fillsFeedScreen(e.currentTarget, containerRef.current))}
        className={`h-full w-full bg-black ${fillsScreen ? "object-cover" : "object-contain"}`}
      />
      {isMuted && shouldLoad && <SoundOffPill onUnmute={unmute} />}
      {isPaused && !scrub && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="animate-rise-in flex h-[72px] w-[72px] items-center justify-center rounded-full bg-black/30 backdrop-blur-sm">
            <PlayIcon className="ml-1 h-9 w-9 text-white/95" />
          </span>
        </div>
      )}
      {heartLayer}

      {scrub && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center">
          <span className="numeral rounded-full bg-black/45 px-3 py-1.5 text-[1rem] text-white backdrop-blur-xl">
            {formatClock(scrub.time)} <span className="text-white/50">/ {formatClock(scrub.duration)}</span>
          </span>
        </div>
      )}

      {/* The scrub line. A tall invisible touch target over a thin
          visible bar, which thickens while it's being dragged. */}
      <div
        onPointerDown={startScrub}
        onClick={(e) => e.stopPropagation()}
        className="absolute inset-x-0 bottom-0 z-[5] flex h-6 touch-none items-end"
        role="slider"
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={scrub ? Math.round((scrub.time / scrub.duration) * 100) : 0}
      >
        <div
          className={`relative w-full overflow-hidden bg-white/20 transition-[height] duration-150 ${scrub ? "h-1.5" : "h-[2px]"}`}
        >
          <div ref={progressFillRef} className="h-full w-full origin-left scale-x-0 bg-white/90" />
          {buffering && !scrub && <div aria-hidden className="animate-feed-buffer absolute inset-0 bg-white" />}
        </div>
      </div>
    </div>
  );
});

/** Shown whenever a post's sound is off. iPhones refuse to start a
 * video with sound until there's been a tap, so the feed falls back to
 * playing muted, and before this the only way back to sound was hidden
 * in the long-press menu: people just heard nothing. */
function SoundOffPill({ onUnmute }: { onUnmute: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onUnmute();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      className="pressable absolute left-3 top-[calc(var(--slide-top-inset,0px)+0.75rem)] z-[6] flex h-9 items-center gap-1.5 rounded-full bg-black/55 pl-2.5 pr-3.5 text-[0.8125rem] font-semibold text-white backdrop-blur-xl"
    >
      <VolumeIcon muted className="h-4 w-4" />
      Tap for sound
    </button>
  );
}

/** A photo post has no audio track of its own, unlike a video — so an
 * attached sound actually plays here (looped, synced to on-screen
 * visibility via the same 60%-visible threshold VideoMedia uses). A video
 * post's attached sound is attribution only — its own audio plays.
 *
 * Browsers refuse to autoplay *audible* media from a non-gesture context,
 * so this falls back to muted playback the instant that happens, and the
 * caption's sound row carries a real tap-to-unmute. */
function PhotoMedia({
  urls,
  shouldLoad,
  soundUrl,
  soundStartMs,
  onLongPress,
  onDoubleTapLike,
  audioRef,
  onMutedChange,
}: {
  urls: string[];
  shouldLoad: boolean;
  soundUrl: string | null;
  /** Where in the attached sound to start — the part the poster picked. */
  soundStartMs: number;
  onLongPress: () => void;
  onDoubleTapLike: () => void;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  onMutedChange: (muted: boolean) => void;
}) {
  const [index, setIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const { spawn, layer: heartLayer } = useFloatingHearts();

  // Loops just the chosen window, not the whole file — see
  // use-sound-segment.ts. The `loop` attribute stays off the element.
  useSoundSegment(audioRef, soundStartMs);

  function handleScroll() {
    const el = containerRef.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }

  useEffect(() => {
    if (!soundUrl || !shouldLoad) return;
    const audio = audioRef.current;
    const container = containerRef.current;
    if (!audio || !container) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.6) {
          // Same Settings → Playback "start with sound" choice as videos.
          audio.muted = isFeedMuted();
          onMutedChange(audio.muted);
          audio.play().catch((err: unknown) => {
            // Only a refusal to start sound before any tap mutes it, and
            // only until the next tap. Anything else isn't a reason to.
            if (!isAutoplayBlocked(err) || audio.muted) return;
            audio.muted = true;
            onMutedChange(true);
            audio.play().catch(() => {});
            onNextGesture(() => {
              if (isFeedMuted()) return;
              audio.muted = false;
              onMutedChange(false);
            });
          });
        } else {
          audio.pause();
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(container);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onMutedChange is the parent's setState
  }, [soundUrl, shouldLoad, audioRef]);

  const handleTap = useDoubleTap(
    () => {},
    () => {
      spawn(lastTapRef.current.x, lastTapRef.current.y);
      onDoubleTapLike();
    },
  );
  const { firedRef, handlers: longPressHandlers } = useLongPress(onLongPress);

  return (
    <div
      className="absolute inset-0"
      onClick={(e) => {
        if (firedRef.current) {
          firedRef.current = false;
          return;
        }
        const rect = e.currentTarget.getBoundingClientRect();
        lastTapRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        handleTap();
      }}
      {...longPressHandlers}
    >
      {/* preload="none": a song is often 4MB+, and this mounts for the
          next post too. play() (when the slide is on screen) loads it. */}
      {soundUrl && shouldLoad && <audio ref={audioRef} src={soundUrl} preload="none" />}

      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
      >
        {urls.map((url, i) => (
          // The whole photo, never cropped, over a blurred copy of itself
          // (the same file, so no extra download).
          <div key={i} className="relative h-full w-full flex-shrink-0 snap-center overflow-hidden bg-black">
            <MediaImg
              src={shouldLoad ? url : undefined}
              sizes={FEED_IMAGE_SIZES}
              loading="lazy"
              className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
            />
            <MediaImg
              src={shouldLoad ? url : undefined}
              sizes={FEED_IMAGE_SIZES}
              loading="lazy"
              className="absolute inset-0 h-full w-full object-contain"
            />
          </div>
        ))}
      </div>
      {heartLayer}
      {urls.length > 1 && (
        <div
          aria-label={`Photo ${index + 1} of ${urls.length}`}
          className="pointer-events-none absolute inset-x-0 bottom-[7px] flex justify-center gap-1.5"
        >
          {urls.map((url, i) => (
            <span
              key={`${url}-${i}`}
              className={`h-1.5 rounded-full shadow-[0_0_3px_rgb(0_0_0/0.5)] transition-all duration-300 ease-[var(--ease-ios)] ${
                i === index ? "w-4 bg-white" : "w-1.5 bg-white/45"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** Two lines of caption, with the rest a tap away — and the scrim behind
 * it deepens when it opens so long text stays readable over any frame. */
function Caption({ text, onExpandedChange }: { text: string; onExpandedChange: (open: boolean) => void }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!expanded) setOverflows(el.scrollHeight > el.clientHeight + 1);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, text]);

  function toggle(e: React.MouseEvent) {
    e.stopPropagation();
    if (!overflows && !expanded) return;
    const next = !expanded;
    setExpanded(next);
    onExpandedChange(next);
  }

  return (
    <div onClick={toggle} className={overflows || expanded ? "cursor-pointer" : undefined}>
      <div
        ref={ref}
        className={`text-[0.9375rem] leading-snug text-white ${
          expanded ? "no-scrollbar max-h-[38vh] overflow-y-auto" : "line-clamp-2"
        }`}
      >
        <CaptionText text={text} className="whitespace-pre-line" />
      </div>
      {(overflows || expanded) && (
        <button type="button" onClick={toggle} className="mt-0.5 text-[0.875rem] font-semibold text-white/70">
          {expanded ? "less" : "more"}
        </button>
      )}
    </div>
  );
}

/** The tagged car's own SORZA score, inside its pill, in its tier's color. */
function ScoreChip({ score }: { score: number }) {
  const tier = rankForScore(score);
  return (
    <span
      title={`SORZA score · ${RANK_LABELS[tier]}`}
      aria-label={`SORZA score ${formatScore(score)}, ${RANK_LABELS[tier]}`}
      className="numeral flex-shrink-0 text-[0.8125rem] font-bold tracking-[-0.01em]"
      style={{ color: RANK_TEXT_COLORS[tier] }}
    >
      {formatScore(score)}
    </span>
  );
}

export function SwipeSlide({
  data,
  slideHeight = "h-[calc(100dvh-56px-64px)]",
  onBlocked,
  onDeleted,
}: {
  data: PostCardData;
  slideHeight?: string;
  /** Lets the surrounding list drop the blocked author's posts the moment
   * the block succeeds — see PostContextMenu. */
  onBlocked?: (authorId: string) => void;
  /** Lets the surrounding list drop your post the moment it's deleted.
   * Without it, deleting takes you to the feed. */
  onDeleted?: (postId: string) => void;
}) {
  const isVideo = data.media[0]?.kind === "video";
  const containerRef = useRef<HTMLDivElement>(null);
  const videoMediaRef = useRef<VideoMediaHandle>(null);
  const photoAudioRef = useRef<HTMLAudioElement>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(data.commentCount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [captionOpen, setCaptionOpen] = useState(false);
  // Mirror of VideoMedia's own mute state, just for PostContextMenu's
  // label — see VideoMediaHandle.
  const [isMuted, setIsMuted] = useState(false);
  const [photoSoundMuted, setPhotoSoundMuted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isOnScreen, setIsOnScreen] = useState(false);
  const [shouldLoadMedia, setShouldLoadMedia] = useState(false);
  const [videoNear, setVideoNear] = useState(false);
  const [likeBurst, setLikeBurst] = useState(0);
  // Local override so an edited caption shows immediately — `data` is a
  // snapshot from whichever server fetch produced this slide.
  const [captionOverride, setCaptionOverride] = useState<string | null | undefined>(undefined);
  const displayedCaption = captionOverride === undefined ? data.post.caption : captionOverride;
  const soundLabel = data.soundArtist ? `${data.soundTitle} · ${data.soundArtist}` : (data.soundTitle ?? "");
  const { liked, count: likeCount, toggle: toggleLike, like } = usePostLike(
    data.post.id,
    data.isLiked,
    data.likeCount,
  );

  function handleToggleLike() {
    if (!liked) setLikeBurst((n) => n + 1);
    toggleLike();
  }

  function handleDoubleTapLike() {
    if (!liked) setLikeBurst((n) => n + 1);
    like();
  }

  function closeMenu() {
    setMenuOpen(false);
    videoMediaRef.current?.resumeAfterMenuClose();
  }

  function togglePhotoSound(e: React.MouseEvent) {
    e.stopPropagation();
    const audio = photoAudioRef.current;
    const next = !photoSoundMuted;
    setPhotoSoundMuted(next);
    setFeedMuted(next);
    if (!audio) return;
    audio.muted = next;
    // A real click, so audible playback is allowed here even if the
    // automatic attempt was refused.
    if (!next) audio.play().catch(() => {});
  }

  // A video loads while it's on screen or one swipe away, and lets go of
  // its file once it's further than that (VideoMedia): the next video is
  // already buffered when the swipe lands, and only a few are ever held.
  useEffect(() => {
    if (!isVideo) return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVideoNear(entry.isIntersecting), {
      root: scrollParent(el),
      rootMargin: "50% 0px",
      threshold: 0,
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isVideo]);

  useEffect(() => {
    // Every post the feed has fetched used to mount a real <video>/<img
    // src> the instant it rendered, regardless of whether it was ever
    // scrolled to — that drove Supabase Storage egress past 300% with a
    // handful of users. A generous rootMargin starts the request a bit
    // before the slide is on screen. Once true it stays true. (Videos
    // use videoNear above instead.)
    if (shouldLoadMedia || isVideo) return;
    const el = containerRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShouldLoadMedia(true);
      },
      { root: scrollParent(el), rootMargin: "150% 0px", threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoadMedia, isVideo]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    // Fires once per crossing into >60% visible, so scrolling away and
    // back attempts a new view each time. The cooldown that prevents
    // over-counting lives server-side (recordPostView).
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting && entry.intersectionRatio > 0.6;
        setIsOnScreen(visible);
        if (visible && data.isAuthenticated) recordViewAction(data.post.id);
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [data.isAuthenticated, data.post.id]);

  const discSpinning = isVideo ? isPlaying : isOnScreen;

  // Once you've stayed on a post, its car and its author's profile load in
  // the background, so tapping either opens instantly.
  const profileHref = `/u/${data.authorUsername}?from=${data.post.id}`;
  const carHref =
    data.vehicleTitle && data.post.vehicle_id ? `/garage/${data.post.vehicle_id}?from=${data.post.id}` : null;
  useDwellPrefetch(carHref ? [carHref, profileHref] : [profileHref], isOnScreen && !data.isOwnPost);

  return (
    <div
      ref={containerRef}
      // Swipe left to the creator's profile, in the app
      // (lib/native/swipe-to-profile.ts reads these).
      data-profile-swipe={profileHref}
      data-profile-username={data.authorUsername}
      data-profile-avatar={data.authorAvatarUrl ?? undefined}
      {...{ [FEED_ANCHOR_ATTR]: data.post.id }}
      className={`relative ${slideHeight} w-full flex-shrink-0 snap-start overflow-hidden bg-black`}
    >
      {data.media.length > 0 &&
        (isVideo ? (
          <VideoMedia
            ref={videoMediaRef}
            url={data.media[0].url}
            shouldLoad={videoNear}
            postId={data.post.id}
            trackCompletion={data.isAuthenticated}
            onDoubleTapLike={handleDoubleTapLike}
            onLongPress={() => setMenuOpen(true)}
            onMutedChange={setIsMuted}
            onPlayingChange={setIsPlaying}
          />
        ) : (
          <PhotoMedia
            urls={data.media.map((m) => m.url)}
            shouldLoad={shouldLoadMedia}
            soundUrl={data.soundUrl}
            soundStartMs={data.soundStartMs}
            onLongPress={() => setMenuOpen(true)}
            onDoubleTapLike={handleDoubleTapLike}
            audioRef={photoAudioRef}
            onMutedChange={setPhotoSoundMuted}
          />
        ))}

      {/* Scrims: a light one under the floating top bar, and an eased one
          along the bottom under the caption. Opening a long caption fades
          a deeper one in over it, so the text stays readable over any
          frame (opacity only, so it never re-lays out the slide). */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/45 to-transparent" />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%]"
        style={{
          background:
            "linear-gradient(to top, rgb(0 0 0 / 0.74) 0%, rgb(0 0 0 / 0.5) 22%, rgb(0 0 0 / 0.2) 52%, transparent 100%)",
        }}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[80%] transition-opacity duration-300 ease-[var(--ease-ios)] ${
          captionOpen ? "opacity-100" : "opacity-0"
        }`}
        style={{ background: "linear-gradient(to top, rgb(0 0 0 / 0.7) 0%, rgb(0 0 0 / 0.55) 45%, transparent 100%)" }}
      />

      <PostContextMenu
        open={menuOpen}
        onClose={closeMenu}
        postId={data.post.id}
        authorId={data.authorId}
        authorUsername={data.authorUsername}
        caption={displayedCaption}
        onCaptionUpdated={setCaptionOverride}
        onBlocked={onBlocked}
        onDeleted={onDeleted ? () => onDeleted(data.post.id) : undefined}
        isOwnPost={data.isOwnPost}
        canReport={data.isAuthenticated && !data.isOwnPost}
        showMuteToggle={isVideo}
        isMuted={isMuted}
        onToggleMute={() => videoMediaRef.current?.toggleMute()}
      />

      {/* Who, what car, what they said, what's playing. */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-5 pl-4 pr-[4.5rem]">
        <div className="pointer-events-auto min-w-0 text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.45)]">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link href={profileHref} className="truncate text-[1.0625rem] font-bold tracking-[-0.015em]">
              {data.authorUsername}
            </Link>
            {data.authorIsVerified && <VerifiedBadge onMedia className="h-[17px] w-[17px] flex-shrink-0" />}
            <span className="flex-shrink-0 text-[0.8125rem] font-medium text-white/60" suppressHydrationWarning>
              · {relativeTime(data.post.created_at)}
            </span>
          </div>

          {(carHref || data.crew) && (
            <div className="mt-2 flex max-w-full flex-wrap gap-1.5">
              {carHref && (
                <Link
                  href={carHref}
                  className="pressable inline-flex h-8 max-w-full items-center gap-1.5 rounded-full bg-black/30 pl-2.5 pr-2 text-[0.8125rem] font-semibold ring-1 ring-inset ring-white/15 backdrop-blur-md [text-shadow:none]"
                >
                  <WheelIcon className="h-4 w-4 flex-shrink-0 text-white/80" />
                  <span className="truncate">{data.vehicleTitle}</span>
                  {data.vehicleRatingScore != null && <ScoreChip score={data.vehicleRatingScore} />}
                  <ChevronRightIcon className="-ml-0.5 h-3.5 w-3.5 flex-shrink-0 text-white/50" />
                </Link>
              )}
              {data.crew && <CrewTag crew={data.crew.crew} logoUrl={data.crew.logoUrl} onMedia />}
            </div>
          )}

          {displayedCaption && (
            <div className="mt-2">
              <Caption text={displayedCaption} onExpandedChange={setCaptionOpen} />
            </div>
          )}

          <div className="mt-2.5 flex items-center gap-3 text-[0.8125rem] font-medium text-white/85">
            {isVideo && !data.soundId && (
              <Link href={profileHref} className="flex min-w-0 max-w-[13rem] items-center gap-1.5">
                <MusicIcon className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="truncate">Original sound · {data.authorUsername}</span>
              </Link>
            )}
            {data.soundTitle && data.soundId ? (
              <div className="flex min-w-0 items-center gap-1.5">
                {!isVideo && data.soundUrl ? (
                  <button
                    type="button"
                    onClick={togglePhotoSound}
                    aria-label={photoSoundMuted ? "Turn sound on" : "Turn sound off"}
                    // A 44px target around a small visible chip.
                    className="-my-2.5 -ml-2.5 flex h-11 w-11 flex-shrink-0 items-center justify-center"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15 backdrop-blur-md">
                      <VolumeIcon muted={photoSoundMuted} className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ) : (
                  <MusicIcon className="h-3.5 w-3.5 flex-shrink-0" />
                )}
                <Link href={`/sounds/${data.soundId}`} className="min-w-0 max-w-[13rem] overflow-hidden">
                  <span className={`flex w-max gap-8 whitespace-nowrap ${soundLabel.length > 24 ? "animate-marquee" : ""}`}>
                    <span>{soundLabel}</span>
                    {soundLabel.length > 24 && <span aria-hidden>{soundLabel}</span>}
                  </span>
                </Link>
              </div>
            ) : null}
            <span
              className="flex flex-shrink-0 items-center gap-1 text-white/60"
              aria-label={`${formatCompactNumber(data.viewCount)} views`}
            >
              <EyeIcon className="h-3.5 w-3.5" />
              <span className="numeral">{formatCompactNumber(data.viewCount)}</span>
            </span>
          </div>
        </div>
      </div>

      {/* The action rail. */}
      <div className="absolute bottom-5 right-1 flex w-14 flex-col items-center gap-3">
        <div className="relative mb-2">
          {data.authorStory ? (
            // Has a story up: the avatar plays it, the way it does everywhere.
            <StoryRing authorId={data.authorId} state={data.authorStory} label={`@${data.authorUsername}'s story`} width={2}>
              <RankFrame score={data.authorBestRatingScore} compact hideBadge className="rounded-full">
                <Avatar username={data.authorUsername} avatarUrl={data.authorAvatarUrl} className="h-10 w-10 text-[0.875rem]" />
              </RankFrame>
            </StoryRing>
          ) : (
            <Link href={profileHref} aria-label={`@${data.authorUsername}'s profile`} className="pressable block">
              <RankFrame score={data.authorBestRatingScore} compact hideBadge className="rounded-full">
                <Avatar
                  username={data.authorUsername}
                  avatarUrl={data.authorAvatarUrl}
                  className="h-11 w-11 border-[1.5px] border-white text-[0.9375rem]"
                />
              </RankFrame>
            </Link>
          )}
          {data.isAuthenticated && !data.isOwnPost && data.isFollowingAuthor === false && (
            <FollowBadge
              authorId={data.authorId}
              authorUsername={data.authorUsername}
              initialIsFollowing={false}
            />
          )}
        </div>

        <LikeAction
          liked={liked}
          count={likeCount}
          onToggle={handleToggleLike}
          isAuthenticated={data.isAuthenticated}
          burstKey={likeBurst}
        />

        <RailAction
          onClick={() => setCommentsOpen(true)}
          label="Comments"
          caption={commentCount > 0 ? formatCompactNumber(commentCount) : null}
        >
          <ChatBubbleIcon className="h-[29px] w-[29px]" />
        </RailAction>

        <SaveButton
          postId={data.post.id}
          initialSaved={data.isSaved}
          initialCount={data.saveCount}
          isAuthenticated={data.isAuthenticated}
          variant="rail"
        />

        <ShareAction postId={data.post.id} />

        {(isVideo || data.soundId) && (
          <SoundDisc
            sound={data.soundId ? { id: data.soundId, title: data.soundTitle ?? "Sound" } : null}
            avatarUrl={data.authorAvatarUrl}
            username={data.authorUsername}
            postId={data.post.id}
            spinning={discSpinning}
          />
        )}
      </div>

      <CommentSheet
        postId={data.post.id}
        isOpen={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        isAuthenticated={data.isAuthenticated}
        initialCount={data.commentCount}
        onCountChange={setCommentCount}
      />
    </div>
  );
}
