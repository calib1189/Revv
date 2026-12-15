"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/ui/icons";
import { useHideBottomNav } from "@/lib/ui/use-hide-bottom-nav";

const subscribeNever = () => () => {};

/** A bottom sheet (Sorza Daily's entry and entry views, the store's item
 * try-on and points packs). Same material and motion as the comment
 * sheet, without its drag-to-close machinery: a close button and a tap
 * on the backdrop are enough here. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const isClient = useSyncExternalStore(subscribeNever, () => true, () => false);
  const panelRef = useRef<HTMLDivElement>(null);
  // Read through a ref so a parent passing a fresh arrow each render
  // doesn't re-run the open effect (and re-toggle the scroll lock).
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useHideBottomNav(open);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseRef.current();
    }
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Focus moves into the sheet (unless something in it already took
    // it, like an autofocused field) and goes back where it was after.
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, isClient]);

  if (!isClient || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="animate-fade-in absolute inset-0 bg-black/55"
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="sheet-surface relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[28px] pb-[env(safe-area-inset-bottom)] outline-none animate-sheet-up sm:mb-6 sm:rounded-[28px]"
      >
        {/* The grabber: says "this is a sheet" at a glance, the way every
            iOS sheet does. Decorative; Close and the backdrop dismiss. */}
        <div aria-hidden className="mx-auto mt-2 h-[5px] w-9 flex-shrink-0 rounded-full bg-foreground/20 sm:hidden" />
        <div className="flex items-center justify-between gap-3 pb-1 pl-5 pr-2.5 pt-0.5 sm:pt-2">
          <h2 className="min-w-0 truncate text-[1.1875rem] font-bold tracking-[-0.02em]">{title}</h2>
          {/* 44px to tap, 32px to see. */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="group flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.08] text-muted transition-[transform,background-color] duration-150 ease-[var(--ease-ios)] group-active:scale-90 group-active:bg-foreground/[0.14]">
              <CloseIcon className="h-4 w-4" />
            </span>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
