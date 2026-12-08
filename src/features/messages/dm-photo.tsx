"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/ui/icons";

/** A photo in a DM: chat-sized in the thread, full screen on tap. */
export function DmPhoto({ url, width, height }: { url: string | null; width: number; height: number }) {
  const [open, setOpen] = useState(false);
  // Tall photos are capped by height, wide ones by width, the way
  // Instagram sizes them in a thread.
  const ratio = width / height;
  const boxWidth = Math.round(Math.min(240, 320 * ratio));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!url) {
    return (
      <div
        className="flex items-center justify-center rounded-[18px] bg-foreground/[0.07] text-[0.8125rem] text-muted"
        style={{ width: boxWidth, aspectRatio: `${width} / ${height}` }}
      >
        Photo unavailable
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open photo"
        className="block overflow-hidden rounded-[18px] bg-foreground/[0.07]"
        style={{ width: boxWidth, aspectRatio: `${width} / ${height}` }}
      >
        {/* Signed, private URLs: next/image's optimizer would cache them
            under a public URL, so these load directly. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" loading="lazy" draggable={false} className="h-full w-full select-none object-cover" />
      </button>
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-label="Photo"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95"
            onClick={() => setOpen(false)}
            // React events bubble out of a portal to the message's
            // long-press/double-tap handler; the viewer isn't part of it.
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onContextMenu={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="max-h-full max-w-full object-contain" />
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="absolute right-3 top-[calc(env(safe-area-inset-top)+0.75rem)] flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
