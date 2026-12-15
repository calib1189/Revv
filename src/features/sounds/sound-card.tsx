"use client";

import Link from "next/link";
import { ChevronRightIcon, PlayIcon, PauseIcon } from "@/components/ui/icons";
import { SoundCover } from "@/features/sounds/sound-cover";
import { formatCompactNumber } from "@/lib/format/compact-number";
import type { Sound } from "@/lib/db/sounds";

/** One row in a sound list — used both for browsing (Discover's Sounds
 * tab, a plain Link to the sound's own page) and for picking (the post
 * composer's sound sheet, an onSelect callback instead of navigating).
 * Exactly one of href/onSelect is expected to be set by the caller.
 *
 * The play control is a sibling of the link/button, never a child of it.
 * Nesting it inside was invalid HTML: React logged a hydration error on
 * every render of the picker, and a nested button's activation is left
 * to the browser to untangle — which is why tapping play could select
 * the sound instead of previewing it. */
export function SoundCard({
  sound,
  usageCount,
  isPlaying,
  onTogglePlay,
  href,
  onSelect,
}: {
  sound: Sound;
  usageCount: number;
  isPlaying: boolean;
  onTogglePlay: () => void;
  href?: string;
  onSelect?: () => void;
}) {
  const label = (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[0.9375rem] font-semibold leading-tight">{sound.title}</span>
      <span className="mt-0.5 block truncate text-[0.8125rem] text-muted">
        {sound.artist_name || "Unknown artist"} · <span className="numeral">{formatCompactNumber(usageCount)}</span> video
        {usageCount === 1 ? "" : "s"}
      </span>
    </span>
  );

  const targetClassName =
    "flex min-h-14 min-w-0 flex-1 items-center gap-3 self-stretch text-left transition-opacity duration-150 active:opacity-60";

  return (
    <div className="flex items-center gap-3 py-2">
      {/* The tile is the play button: its note turns to moving bars while
          it plays. */}
      <button
        type="button"
        onClick={onTogglePlay}
        aria-label={isPlaying ? `Pause ${sound.title}` : `Play ${sound.title}`}
        aria-pressed={isPlaying}
        className="pressable relative flex-shrink-0 rounded-[13px]"
      >
        <SoundCover seed={sound.id} playing={isPlaying} size="md" />
        <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background ring-2 ring-background">
          {isPlaying ? <PauseIcon className="h-2.5 w-2.5" /> : <PlayIcon className="ml-px h-2.5 w-2.5" />}
        </span>
      </button>

      {href ? (
        <Link href={href} className={targetClassName}>
          {label}
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
        </Link>
      ) : (
        <button type="button" onClick={onSelect} className={targetClassName}>
          {label}
          <span className="flex h-8 flex-shrink-0 items-center rounded-full bg-foreground/[0.08] px-3.5 text-[0.8125rem] font-semibold text-foreground">
            Use
          </span>
        </button>
      )}
    </div>
  );
}
