"use client";

import { useState, useTransition } from "react";
import { MediaImg } from "@/components/ui/media-img";
import { Sheet } from "@/components/ui/sheet";
import { CheckIcon, ChevronRightIcon } from "@/components/ui/icons";
import { setBattleVideoAction } from "@/features/battles/actions";

export interface BattleVideoOptions {
  /** "auto", "photo" or a video's media id (lib/battles/battle-video). */
  choice: string;
  heroUrl: string | null;
  /** The car's name as battles show it, and its owner. */
  title: string;
  username: string | null;
  /** This car's videos, newest first. */
  videos: { mediaId: string; url: string }[];
}

interface Option {
  key: string;
  label: string;
  /** What plays for this option: a video, or null for the photo. */
  videoUrl: string | null;
}

function optionsFor({ videos, heroUrl }: BattleVideoOptions): Option[] {
  const list: Option[] = [];
  if (videos[0]) list.push({ key: "auto", label: "Latest", videoUrl: videos[0].url });
  videos.forEach((v, i) => list.push({ key: v.mediaId, label: `Clip ${videos.length - i}`, videoUrl: v.url }));
  if (heroUrl) list.push({ key: "photo", label: "Photo", videoUrl: null });
  return list;
}

function describe(option: Option | undefined): string {
  if (!option) return "Your latest video";
  if (option.key === "auto") return "Your latest video";
  if (option.key === "photo") return "Photo only";
  return option.label;
}

/** A still frame of a clip, for thumbnails: half a second in, never played. */
function Frame({ url, className }: { url: string; className: string }) {
  return <video src={`${url}#t=0.5`} muted playsInline preload="metadata" aria-hidden className={className} />;
}

/** The Build Battles row on the owner's car page: what the car shows in
 * battles, and a sheet to change it with a live preview of the battle. */
export function BattleVideoPicker({ vehicleId, options }: { vehicleId: string; options: BattleVideoOptions }) {
  const all = optionsFor(options);
  const [saved, setSaved] = useState(options.choice);
  const [draft, setDraft] = useState(options.choice);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const current = all.find((o) => o.key === saved) ?? all[0];
  const preview = all.find((o) => o.key === draft) ?? all[0];

  function openSheet() {
    setDraft(saved);
    setError(null);
    setOpen(true);
  }

  function save() {
    if (draft === saved) {
      setOpen(false);
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await setBattleVideoAction(vehicleId, draft);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(draft);
      setOpen(false);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={openSheet}
        className="pressable flex items-center gap-3 border-t border-border pt-3 text-left"
      >
        <span className="relative h-[52px] w-[38px] flex-shrink-0 overflow-hidden rounded-[10px] bg-black ring-1 ring-white/10">
          {current?.videoUrl ? (
            <Frame url={current.videoUrl} className="h-full w-full object-cover" />
          ) : (
            <MediaImg src={options.heroUrl} sizes="38px" className="h-full w-full object-cover" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[0.9375rem] font-semibold">Battle video</span>
          <span className="block truncate text-[0.8125rem] text-muted">{describe(current)}</span>
        </span>
        <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Battle video">
        <p className="text-[0.875rem] text-muted">What voters see when your car is in a battle.</p>

        <BattlePreview options={options} option={preview} />

        <div className="-mx-5 mt-6 overflow-x-auto px-5 pb-1 pt-1">
          <div className="flex gap-3" role="radiogroup" aria-label="Battle video">
            {all.map((o) => {
              const selected = o.key === draft;
              return (
                <button
                  key={o.key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setDraft(o.key)}
                  className="pressable flex w-[68px] flex-shrink-0 flex-col items-center gap-2"
                >
                  <span
                    className={`relative block h-[96px] w-[68px] overflow-hidden rounded-[14px] bg-black transition-[box-shadow,opacity] duration-200 ${
                      selected
                        ? "opacity-100 shadow-[0_0_0_2px_var(--background),0_0_0_4px_var(--foreground)]"
                        : "opacity-55 ring-1 ring-white/10"
                    }`}
                  >
                    {o.videoUrl ? (
                      <Frame url={o.videoUrl} className="h-full w-full object-cover" />
                    ) : (
                      <MediaImg src={options.heroUrl} sizes="68px" className="h-full w-full object-cover" />
                    )}
                    {selected && (
                      <span className="animate-fade-in absolute right-1.5 top-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-white text-black">
                        <CheckIcon className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </span>
                  <span className={`text-[0.75rem] ${selected ? "font-semibold text-foreground" : "text-muted"}`}>
                    {o.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && <p className="mt-3 text-center text-[0.8125rem] text-danger">{error}</p>}

        <button
          type="button"
          onClick={save}
          disabled={isPending}
          className="pressable mt-5 flex h-12 w-full items-center justify-center rounded-full bg-white text-[1rem] font-semibold text-black disabled:opacity-60"
        >
          {isPending ? "Saving…" : draft === saved ? "Done" : "Use this"}
        </button>
      </Sheet>
    </>
  );
}

/** A small battle screen with the chosen clip playing in the top half,
 * framed like the real arena: your car above, the opponent below. */
function BattlePreview({ options, option }: { options: BattleVideoOptions; option: Option | undefined }) {
  return (
    <div className="mt-5 flex justify-center">
      <div className="relative aspect-[9/16] w-[min(220px,60vw)] overflow-hidden rounded-[30px] bg-black shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10">
        {/* your car */}
        <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden">
          <MediaImg src={options.heroUrl} sizes="220px" className="absolute inset-0 h-full w-full object-cover" />
          {option?.videoUrl && (
            <video
              key={option.videoUrl}
              src={option.videoUrl}
              muted
              loop
              playsInline
              autoPlay
              preload="auto"
              aria-hidden
              className="animate-fade-in absolute inset-0 h-full w-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-black/35" />
          <span className="micro-label absolute left-3 top-3 text-[0.5625rem] text-white/80">Build Battle</span>
          <div className="absolute inset-x-0 bottom-0 p-3 pb-6">
            <p className="truncate text-[0.875rem] font-semibold leading-tight text-white">{options.title}</p>
            {options.username && <p className="mt-0.5 truncate text-[0.6875rem] text-white/65">@{options.username}</p>}
          </div>
        </div>

        {/* the opponent: unknown until the battle is drawn */}
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(160deg,#1d1d20,#0b0b0d)]">
          <p className="absolute inset-0 flex items-center justify-center text-[0.75rem] text-white/30">Your opponent</p>
          <div className="absolute inset-x-0 bottom-0 p-3">
            <span className="block h-2.5 w-20 rounded-full bg-white/10" />
            <span className="mt-1.5 block h-2 w-12 rounded-full bg-white/[0.06]" />
          </div>
        </div>

        <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-[0.6875rem] font-bold tracking-tight text-black shadow-[0_4px_14px_rgba(0,0,0,0.5)]">
          VS
        </span>
      </div>
    </div>
  );
}
