"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHideBottomNav } from "@/lib/ui/use-hide-bottom-nav";

const subscribeNever = () => () => {};
const DISMISS_DISTANCE = 110;

/** The Garage Pulse's sheet. A solid page rising over the Garage whose
 * content runs edge to edge (the photo goes under the rounded top), with
 * a grabber and a "Done" floating over it. Closes with Done, a tap
 * outside, Escape, or a swipe down on the top edge. */
export function PulseSheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const isClient = useSyncExternalStore(subscribeNever, () => true, () => false);
  useHideBottomNav(open);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!isClient || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label="Your garage pulse">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 animate-fade-in bg-black/65" />
      <div
        className="animate-sheet-up relative flex max-h-[95dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] bg-background pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_0_rgb(255_255_255/0.1)] sm:mb-6 sm:rounded-[30px]"
        style={{
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.2, 0.8, 0.2, 1)",
        }}
      >
        <div
          className="absolute inset-x-0 top-0 z-10 h-14 touch-none"
          onTouchStart={(e) => {
            startY.current = e.touches[0].clientY;
            setDragging(true);
          }}
          onTouchMove={(e) => {
            if (startY.current === null) return;
            setDragY(Math.max(0, e.touches[0].clientY - startY.current));
          }}
          onTouchEnd={() => {
            setDragging(false);
            startY.current = null;
            // Reset either way: the sheet stays mounted while closed, so a
            // swipe-dismissed one used to reopen still dragged half off.
            setDragY(0);
            if (dragY > DISMISS_DISTANCE) onClose();
          }}
        />
        <div className="pointer-events-none absolute left-1/2 top-2.5 z-20 h-[5px] w-9 -translate-x-1/2 rounded-full bg-white/55" />
        <button
          type="button"
          onClick={onClose}
          className="pressable absolute right-4 top-4 z-20 flex h-9 items-center rounded-full bg-black/45 px-4 text-[0.9375rem] font-semibold text-white backdrop-blur-md"
        >
          Done
        </button>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
