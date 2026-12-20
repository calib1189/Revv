"use client";

import { useEffect, useState } from "react";
import { Sheet } from "@/components/ui/sheet";
import { TeeTurntable } from "@/features/shop/tee-turntable";
import { TeeZoomViewer } from "@/features/shop/tee-zoom-viewer";
import { CheckIcon, ExpandIcon } from "@/components/ui/icons";
import { teeBag, useTeeBag } from "@/features/shop/use-tee-bag";
import { bagCount, TEE_BAG_MAX } from "@/lib/merch/bag";
import {
  TEE_BLANKS,
  TEE_COLOR_INFO,
  teeFitSuffix,
  teeFromCents,
  teeSizes,
  teeColors,
  teeDefaultColor,
  teeDropEndLabel,
  teeDefaultFit,
  teeFits,
  teeOnSale,
  teePhotos3d,
  teePhotos4k,
  teePriceCents,
  type TeeColor,
  type TeeDesign,
  type TeeFit,
  type TeeSize,
} from "@/lib/merch/products";
import { formatUsd } from "@/lib/points/packs";
import { DropCountdown, useDropCountdown } from "@/features/shop/drop-countdown";

/** One tee: spin it in 3D, pick a fit, a colour and a size, add it to the
 * bag (several shirts check out together). */
export function TeeSheet({
  design,
  open,
  onClose,
  onViewBag,
}: {
  design: TeeDesign;
  open: boolean;
  onClose: () => void;
  onViewBag: () => void;
}) {
  // Opens on the back: that's where each design's main artwork is.
  const [side, setSide] = useState<"front" | "back">("back");
  const [snap, setSnap] = useState<{ side: "front" | "back"; n: number } | null>(null);
  const [size, setSize] = useState<TeeSize | null>(null);
  // "Added" shows on the button for a moment after each add.
  const [added, setAdded] = useState(0);
  const bagSize = bagCount(useTeeBag());
  const bagFull = bagSize >= TEE_BAG_MAX;
  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(0), 1600);
    return () => clearTimeout(t);
  }, [added]);
  const [zoomSide, setZoomSide] = useState<"front" | "back" | null>(null);
  const [fit, setFit] = useState<TeeFit>(() => teeDefaultFit(design));
  const [colorId, setColorId] = useState<TeeColor>(() => teeDefaultColor(design, teeDefaultFit(design)));
  const fits = teeFits(design);
  const blank = TEE_BLANKS[fit];
  const colors = teeColors(design, fit);
  const photos = teePhotos3d(design.id, colorId, fit);
  const color = TEE_COLOR_INFO[colorId];
  const sizes = teeSizes(fit);
  const fromCents = teeFromCents(fit);

  function pickFit(next: TeeFit) {
    if (next === fit) return;
    setFit(next);
    // drop a size this fit isn't sold in
    if (size && !teeSizes(next).includes(size)) setSize(null);
    // keep the colour if this fit has it, otherwise the fit's own default
    if (!teeColors(design, next).includes(colorId)) setColorId(teeDefaultColor(design, next));
  }
  const dropEnd = teeDropEndLabel(design);
  // Checked again on the server at checkout; this just stops a stale sheet
  // offering it, the second the countdown runs out.
  const { ended } = useDropCountdown(design.endsAt);
  const onSale = teeOnSale(design) && !ended;

  function add() {
    if (!size || !onSale || bagFull) return;
    teeBag.add({ designId: design.id, fit, color: colorId, size, quantity: 1 });
    setAdded((n) => n + 1);
  }

  return (
    <Sheet open={open} onClose={onClose} title={design.name}>
      {zoomSide && (
        <TeeZoomViewer
          name={`${design.name}${teeFitSuffix(fit)}, ${color.label.toLowerCase()}`}
          photos={teePhotos4k(design.id, colorId, fit)}
          previews={photos}
          initialSide={zoomSide}
          onClose={() => setZoomSide(null)}
        />
      )}
      <div className="flex flex-col gap-5">
        <div className="relative overflow-hidden rounded-[28px] bg-[radial-gradient(70%_60%_at_50%_38%,#5a5a64,#1e1e23_72%)] px-6 pb-5 pt-4">
          <button
            type="button"
            onClick={() => setZoomSide(side)}
            aria-label={`View the ${side} in 4K, full screen`}
            className="pressable absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-[0.75rem] font-bold text-white backdrop-blur-md"
          >
            <ExpandIcon className="h-3.5 w-3.5" />
            4K
          </button>
          <TeeTurntable
            front={photos.front}
            back={photos.back}
            alt={`${design.name}${teeFitSuffix(fit)} tee`}
            snapTo={snap}
            onSideChange={setSide}
            onTap={setZoomSide}
            initialSide="back"
            className="mx-auto w-full max-w-[290px]"
          />
          <div className="mt-3 flex justify-center gap-1 rounded-full bg-black/35 p-1 backdrop-blur-md" role="radiogroup" aria-label="Side">
            {(["front", "back"] as const).map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={side === s}
                onClick={() => setSnap((prev) => ({ side: s, n: (prev?.n ?? 0) + 1 }))}
                className={`pressable rounded-full px-4 py-1.5 text-[0.8125rem] font-semibold capitalize transition-colors ${
                  side === s ? "bg-white text-black" : "text-white/70"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          {design.endsAt && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-[16px] bg-accent/12 px-3.5 py-2.5 ring-1 ring-accent/25">
              <div>
                <p className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-accent">{onSale ? "Limited drop" : "Drop ended"}</p>
                <p className="text-[0.75rem] text-muted">{onSale ? `Gone after ${dropEnd}` : `Ended ${dropEnd}`}</p>
              </div>
              {onSale && <DropCountdown endsAt={design.endsAt} className="text-[1.0625rem] font-extrabold text-foreground" />}
            </div>
          )}
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[1.375rem] font-bold tracking-[-0.02em]">{design.name}</p>
            <p className="numeral flex-shrink-0 text-[1.25rem] font-bold">{formatUsd(size ? teePriceCents(size, fit) : fromCents)}</p>
          </div>
          <p className="mt-1 flex items-center gap-2 text-[0.8125rem] text-muted">
            <span className="h-3.5 w-3.5 rounded-full ring-1 ring-white/30" style={{ background: color.swatch }} />
            {color.label} · {blank.name}
          </p>
          <p className="mt-2 text-[0.875rem] leading-snug text-muted">{design.detail}.</p>
        </div>

        {fits.length > 1 && (
          <div>
            <p className="mb-2 text-[0.8125rem] font-semibold">Fit</p>
            <div className={`grid gap-1.5 ${fits.length > 2 ? "grid-cols-3" : "grid-cols-2"}`} role="radiogroup" aria-label="Fit">
              {fits.map((f) => {
                const selected = f === fit;
                return (
                  <button
                    key={f}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => pickFit(f)}
                    className={`pressable flex h-12 items-center justify-center rounded-[14px] text-[0.875rem] font-semibold ring-1 transition-colors ${
                      selected ? "bg-foreground text-background ring-foreground" : "bg-foreground/[0.04] ring-border"
                    }`}
                  >
                    {TEE_BLANKS[f].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2 text-[0.8125rem] font-semibold">Color</p>
          <div className={`grid gap-1.5 ${colors.length === 4 ? "grid-cols-2" : "grid-cols-3"}`} role="radiogroup" aria-label="Color">
            {colors.map((c) => {
              const info = TEE_COLOR_INFO[c];
              const selected = c === colorId;
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setColorId(c)}
                  className={`pressable flex h-12 items-center justify-center gap-2 rounded-[14px] text-[0.875rem] font-semibold ring-1 transition-colors ${
                    selected ? "bg-foreground text-background ring-foreground" : "bg-foreground/[0.04] ring-border"
                  }`}
                >
                  <span
                    aria-hidden
                    className={`h-4 w-4 rounded-full ring-1 ${selected ? "ring-background/40" : "ring-white/30"}`}
                    style={{ background: info.swatch }}
                  />
                  {info.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between">
            <p className="text-[0.8125rem] font-semibold">Size</p>
            <p className="text-[0.75rem] text-muted">{blank.sizeNote}</p>
          </div>
          <div className={`grid gap-1.5 ${sizes.length > 5 ? "grid-cols-6" : "grid-cols-5"}`} role="radiogroup" aria-label="Size">
            {sizes.map((s) => {
              const selected = s === size;
              const extra = teePriceCents(s, fit) - fromCents;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={extra > 0 ? `${s}, ${formatUsd(extra)} more` : s}
                  onClick={() => setSize(s)}
                  className={`pressable flex h-12 flex-col items-center justify-center rounded-[14px] text-[0.875rem] font-semibold ring-1 transition-colors ${
                    selected ? "bg-foreground text-background ring-foreground" : "bg-foreground/[0.04] ring-border"
                  }`}
                >
                  {s}
                  {extra > 0 && <span className={`numeral text-[0.625rem] leading-none ${selected ? "text-background/70" : "text-muted"}`}>+{Math.round(extra / 100)}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={add}
              disabled={!size || !onSale || bagFull}
              className="pressable flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full bg-accent text-[1rem] font-semibold text-accent-foreground disabled:opacity-55"
            >
              {!onSale ? (
                "This drop has ended"
              ) : added ? (
                <>
                  <CheckIcon className="h-[18px] w-[18px]" />
                  Added to bag
                </>
              ) : bagFull ? (
                `Bag is full (${TEE_BAG_MAX})`
              ) : size ? (
                `Add to bag · ${formatUsd(teePriceCents(size, fit))}`
              ) : (
                "Pick a size"
              )}
            </button>
            {bagSize > 0 && (
              <button
                type="button"
                onClick={onViewBag}
                aria-label={`View bag, ${bagSize} ${bagSize === 1 ? "shirt" : "shirts"}`}
                className="pressable flex h-[52px] flex-shrink-0 items-center gap-1.5 rounded-full bg-foreground/[0.08] px-5 text-[0.9375rem] font-semibold ring-1 ring-border"
              >
                Bag
                <span className="numeral flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-foreground px-1.5 text-[0.75rem] font-bold text-background">
                  {bagSize}
                </span>
              </button>
            )}
          </div>
          <p className="mt-2 text-center text-[0.75rem] text-muted">
            Printed to order · Free US shipping{dropEnd && onSale ? ` · Gone after ${dropEnd}` : ""}
          </p>
        </div>
      </div>
    </Sheet>
  );
}
