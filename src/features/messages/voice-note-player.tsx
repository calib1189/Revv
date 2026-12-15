"use client";

import { useEffect, useRef, useState } from "react";
import { PauseIcon, PlayIcon } from "@/components/ui/icons";
import { formatVoiceDuration } from "@/lib/messages/attachment";

// A fixed bar pattern rather than a real waveform: drawing the real one
// would mean downloading and decoding every voice note just to show the
// thread. Seeded by the path so each note looks its own.
function bars(seed: string, count: number): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return Array.from({ length: count }, () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return 0.25 + ((h >>> 0) % 1000) / 1333;
  });
}

/** A voice note bubble: play/pause, a bar strip that fills as it plays,
 * and the time left. */
export function VoiceNotePlayer({
  url,
  durationMs,
  seed,
  mine,
}: {
  url: string | null;
  durationMs: number;
  seed: string;
  mine: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const heights = bars(seed, 28);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setProgress(audio.currentTime * 1000);
    const onEnd = () => {
      setPlaying(false);
      setProgress(0);
    };
    const onPause = () => setPlaying(false);
    const onPlay = () => setPlaying(true);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("ended", onEnd);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("play", onPlay);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("play", onPlay);
    };
  }, []);

  function toggle() {
    const audio = audioRef.current;
    if (!audio || !url) return;
    if (audio.paused) {
      // One voice note at a time across the thread.
      document.querySelectorAll<HTMLAudioElement>("audio[data-voice-note]").forEach((a) => a !== audio && a.pause());
      void audio.play().catch(() => setPlaying(false));
    } else {
      audio.pause();
    }
  }

  const fraction = durationMs > 0 ? Math.min(1, progress / durationMs) : 0;
  const shown = playing || progress > 0 ? durationMs - progress : durationMs;

  return (
    <div
      className={`flex w-[13.5rem] items-center gap-2.5 rounded-[20px] py-2 pl-2 pr-3.5 ${
        mine ? "bg-accent text-white" : "bg-foreground/[0.09] text-foreground"
      }`}
    >
      {url && <audio ref={audioRef} src={url} preload="none" data-voice-note="" />}
      <button
        type="button"
        onClick={toggle}
        disabled={!url}
        aria-label={playing ? "Pause voice message" : "Play voice message"}
        className={`pressable flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${
          mine ? "bg-white/25" : "bg-foreground/10"
        }`}
      >
        {playing ? <PauseIcon className="h-4 w-4" /> : <PlayIcon className="h-4 w-4 translate-x-[1px]" />}
      </button>
      <span aria-hidden className="flex h-6 min-w-0 flex-1 items-center gap-[2px]">
        {heights.map((h, i) => (
          <span
            key={i}
            className={`w-[2.5px] flex-shrink-0 rounded-full transition-opacity ${
              i / heights.length < fraction ? "opacity-100" : "opacity-45"
            } ${mine ? "bg-white" : "bg-foreground"}`}
            style={{ height: `${Math.round(h * 100)}%` }}
          />
        ))}
      </span>
      <span className="flex-shrink-0 text-[0.75rem] tabular-nums opacity-90">
        {url ? formatVoiceDuration(shown) : "Unavailable"}
      </span>
    </div>
  );
}
