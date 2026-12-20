"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { RatingReveal } from "@/features/garage/rating-reveal";
import { AiDisclosure } from "@/features/garage/ai-disclosure";
import { Button, buttonClassName } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Callout } from "@/components/ui/callout";
import { SUBSCORE_ORDER, subscoreLabels } from "@/lib/rating/subscore-labels";
import { formatScore } from "@/lib/rating/share-text";
import { RANK_LABELS, rankForScore } from "@/lib/rating/rank";
import { quickRateAction, type QuickRateResult } from "@/features/quick-rate/actions";
import type { BuildRating } from "@/lib/providers/rating-provider";

/** Longest side of the photo sent for rating: plenty for the AI and the
 * card, and small enough to upload quickly on a phone. */
const MAX_SIDE = 1600;

/** The photo upright (EXIF applied), shrunk, as a JPEG. */
async function preparePhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that photo."))), "image/jpeg", 0.86),
  );
}

function cardFile(base64: string): File {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], "sorza-score.png", { type: "image/png" });
}

type Phase = "form" | "revealing" | "result";

/** /rate: a real SORZA rating from one photo, no account needed, ending on
 * a share card and the way into the app. */
export function QuickRate({ signedIn }: { signedIn: boolean }) {
  const [phase, setPhase] = useState<Phase>("form");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [car, setCar] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [revealResult, setRevealResult] = useState<BuildRating | null>(null);
  const [result, setResult] = useState<QuickRateResult | null>(null);
  const [card, setCard] = useState<{ file: File; url: string } | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Set the moment "Rate my car" is tapped. The photo is resized before
  // the reveal opens (and the button disables), so a double tap used to
  // send two ratings.
  const rateInFlight = useRef(false);
  const [preparing, setPreparing] = useState(false);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => () => {
    if (card) URL.revokeObjectURL(card.url);
  }, [card]);

  function pick(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("That file isn't a photo.");
      return;
    }
    setError(null);
    setPhoto(file);
    setPreview(URL.createObjectURL(file));
  }

  async function rate() {
    if (rateInFlight.current) return;
    rateInFlight.current = true;
    setPreparing(true);
    try {
      await runRate();
    } finally {
      rateInFlight.current = false;
      setPreparing(false);
    }
  }

  async function runRate() {
    if (!photo) return setError("Add a photo of your car.");
    if (car.trim().length < 2) return setError("Say what the car is, like “2019 Mustang GT”.");
    setError(null);
    let prepared: Blob;
    try {
      prepared = await preparePhoto(photo);
    } catch {
      return setError("Couldn't read that photo. Try another one.");
    }
    const form = new FormData();
    form.set("photo", new File([prepared], "car.jpg", { type: "image/jpeg" }));
    form.set("car", car);
    form.set("source", new URLSearchParams(window.location.search).get("src") ?? "");
    setRevealResult(null);
    setPhase("revealing");
    let res: QuickRateResult;
    try {
      res = await quickRateAction(form);
    } catch {
      res = { error: "Couldn't rate that photo right now. Try again in a bit." };
    }
    if (!res.rating) {
      setPhase("form");
      setError(res.error ?? "Couldn't rate that photo right now.");
      return;
    }
    setResult(res);
    if (res.card) {
      const file = cardFile(res.card);
      setCard({ file, url: URL.createObjectURL(file) });
    }
    setRevealResult(res.rating);
  }

  async function share() {
    if (!card || !result?.rating) return;
    const text = `My ${car.trim()} scored ${formatScore(result.rating.score)} on SORZA. What does yours get? sorza.net/rate`;
    if (navigator.canShare?.({ files: [card.file] })) {
      try {
        await navigator.share({ files: [card.file], text });
      } catch {
        // Share sheet dismissed.
      }
      return;
    }
    const a = document.createElement("a");
    a.href = card.url;
    a.download = "sorza-score.png";
    a.click();
    setShareNote("Saved. Post it and tag @sorza");
  }

  function again() {
    setPhase("form");
    setPhoto(null);
    setPreview(null);
    setCar("");
    setResult(null);
    setCard(null);
    setShareNote(null);
  }

  const labels = subscoreLabels("car");
  const rating = result?.rating ?? null;

  if (phase === "result" && rating) {
    const tier = rankForScore(rating.score);
    return (
      <div className="mx-auto w-full max-w-md px-5 pb-16 pt-6">
        <p className="micro-label text-muted">{rating.isMock ? "Preview rating (mock AI)" : "Your SORZA score"}</p>
        <h1 className="mt-2 text-balance text-[2rem] font-bold leading-[1.05] tracking-[-0.035em]">
          {car.trim()}: {formatScore(rating.score)}
        </h1>
        <p className="mt-1 text-[0.9375rem] text-muted">{RANK_LABELS[tier]} rank</p>

        {card ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob URL
          <img src={card.url} alt={`${car.trim()} scored ${formatScore(rating.score)} on SORZA`} className="mt-5 w-full rounded-[24px]" />
        ) : (
          <ul className="glass-raised mt-5 flex flex-col gap-3 rounded-[24px] p-5">
            {SUBSCORE_ORDER.map((key) => (
              <li key={key} className="flex items-center justify-between text-[0.9375rem]">
                <span className="text-foreground/70">{labels[key]}</span>
                <span className="font-semibold tabular-nums">{Math.round(rating.subscores[key])}</span>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-5 text-[0.9375rem] leading-relaxed text-foreground/85">{rating.strengths}</p>
        <p className="mt-2 text-[0.875rem] leading-relaxed text-muted">{rating.limitingFactors}</p>

        <div className="mt-6 flex flex-col gap-3">
          {card && (
            <Button type="button" onClick={share} className="h-12 w-full text-[1rem] font-semibold">
              Share my score
            </Button>
          )}
          {shareNote && <p className="text-center text-[0.8125rem] text-muted">{shareNote}</p>}
          {signedIn ? (
            <Link href="/garage/new" className={buttonClassName("secondary", "h-12 w-full text-[1rem] font-semibold")}>
              Add it to your garage to get ranked
            </Link>
          ) : (
            <Link href="/signup?src=rate" className={buttonClassName("secondary", "h-12 w-full text-[1rem] font-semibold")}>
              Put it on the leaderboard. Sign up free
            </Link>
          )}
          <p className="text-center text-[0.8125rem] text-muted">
            In the app, more photos and your mods list give a fuller score, and you can battle other builds.
          </p>
          {result?.remaining != null && result.remaining > 0 && (
            <button type="button" onClick={again} className="pressable mt-1 h-11 text-[0.9375rem] font-medium text-muted">
              Rate another car ({result.remaining} left today)
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md px-5 pb-16 pt-6">
      <p className="micro-label text-muted">Free · no sign-up</p>
      <h1 className="mt-2 text-balance text-[2.25rem] font-bold leading-[1.05] tracking-[-0.035em]">What does your car score?</h1>
      <p className="mt-2 text-[1rem] leading-relaxed text-muted">
        One photo. SORZA&apos;s AI rates it out of 100 on looks, power, fitment, interior and mods.
      </p>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="pressable glass-raised mt-6 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[24px]"
        aria-label={preview ? "Change photo" : "Add a photo of your car"}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob URL
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-1 text-center">
            <span className="text-[1.0625rem] font-semibold">Add a photo</span>
            <span className="text-[0.8125rem] text-muted">The whole car, in good light, works best</span>
          </span>
        )}
      </button>
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />

      <label className="mt-5 block">
        <span className="text-[0.875rem] font-medium">What is it?</span>
        <Input
          value={car}
          onChange={(e) => setCar(e.target.value)}
          maxLength={60}
          placeholder="2019 Mustang GT"
          className="mt-2 text-[1rem]"
        />
      </label>

      {error && (
        <div className="mt-4">
          <Callout tone="danger">{error}</Callout>
        </div>
      )}

      <Button type="button" onClick={rate} disabled={phase === "revealing" || preparing} className="mt-6 h-12 w-full text-[1rem] font-semibold">
        Rate my car
      </Button>
      <AiDisclosure kind="quick" className="mt-3 text-center" />

      {phase === "revealing" && (
        <RatingReveal
          result={revealResult}
          onDone={() => {
            setPhase("result");
            window.scrollTo(0, 0);
          }}
          kind="car"
        />
      )}
    </div>
  );
}
