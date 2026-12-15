"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { PlusIcon, WheelIcon, CameraIcon, TimerIcon, CrewIcon, CloseIcon, StoryIcon } from "@/components/ui/icons";

const ITEMS = [
  { href: "/garage/new", label: "Add Vehicle", subtitle: "Bring a car into your garage", icon: WheelIcon },
  { href: "/feed/new", label: "Post", subtitle: "Share a photo or video", icon: CameraIcon },
  { href: "/stories/new", label: "Story", subtitle: "Share something for 24 hours", icon: StoryIcon },
  { href: "/discover", label: "Create Meet", subtitle: "Plan a car meet", icon: TimerIcon },
  { href: "/crews/new", label: "Create Crew", subtitle: "Start a community", icon: CrewIcon },
] as const;

/** The "+" button's SORZA-specific creation hub — every real thing this
 * app lets you make, not just "compose a post" the way a general social
 * app's plus button would. Deliberately doesn't include a shop listing:
 * SORZA's shops come from an external places directory (you can promote
 * an existing one, see features/shops/promote-this-shop.tsx), there's no
 * "create a shop" flow to link to. */
export function CreateMenu({ immersive = false }: { immersive?: boolean } = {}) {
  const [isOpen, setIsOpen] = useState(false);

  // While it's up: Escape closes it and the page behind holds still (which
  // is also what tells pull-to-refresh to stay out of it).
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  return (
    <>
      {/* Sits in the same 4.5rem column every other tab uses so the row
          stays evenly spaced, and the whole column is the tap target,
          like the other tabs, not just the small key drawn in it. The
          key is solid foreground with the plus cut out of it: the one
          filled shape in the bar, so it reads as the bar's action
          without spending the accent (red stays for "you are here"). */}
      <button
        type="button"
        aria-label="Create"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className="group flex w-[4.5rem] flex-shrink-0 items-center justify-center"
      >
        <span
          className={`flex h-[1.875rem] w-11 items-center justify-center rounded-[10px] transition-transform duration-150 ease-[var(--ease-ios)] group-active:scale-[0.88] ${
            immersive ? "bg-white text-black" : "bg-foreground text-background"
          }`}
        >
          <PlusIcon className="h-4 w-4" strokeWidth={3} />
        </span>
      </button>

      {/* Portalled to <body>: this button lives inside the bottom tab bar,
          whose backdrop-filter makes it the containing block and stacking
          context for anything "fixed" inside it. Rendered in place, the
          sheet's backdrop only covered the tab bar's own strip and its z-30
          only counted within the bar's z-10 — so the page stayed undimmed
          and anything layered above the bar (the profile's Posts / Garage /
          Awards tabs) drew straight through the sheet. */}
      {isOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-menu-title"
          className="fixed inset-0 z-[80] flex items-end justify-center"
        >
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => setIsOpen(false)}
            className="animate-fade-in absolute inset-0 bg-black/55"
          />
          <div className="sheet-surface animate-sheet-up relative z-10 w-full max-w-lg rounded-t-[28px] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2 sm:mb-6 sm:rounded-[28px]">
            <div aria-hidden className="mx-auto mb-1.5 h-[5px] w-9 rounded-full bg-foreground/20" />
            <div className="mb-1 flex items-center justify-between pl-1">
              <h2 id="create-menu-title" className="text-[1.1875rem] font-bold tracking-[-0.02em]">
                Create
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setIsOpen(false)}
                className="group -mr-1.5 flex h-11 w-11 items-center justify-center rounded-full"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.08] text-muted transition-[transform,background-color] duration-150 ease-[var(--ease-ios)] group-active:scale-90 group-active:bg-foreground/[0.14]">
                  <CloseIcon className="h-4 w-4" />
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-0.5">
              {ITEMS.map(({ href, label, subtitle, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setIsOpen(false)}
                  className="flex min-h-[60px] items-center gap-3.5 rounded-[18px] px-2 py-2.5 transition-[background-color,transform] duration-150 ease-[var(--ease-ios)] hover:bg-foreground/[0.05] active:scale-[0.985] active:bg-foreground/[0.08]"
                >
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[13px] bg-foreground/[0.07] text-foreground">
                    <Icon className="h-[1.375rem] w-[1.375rem]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.9375rem] font-semibold">{label}</span>
                    <span className="mt-0.5 block truncate text-[0.8125rem] text-muted">{subtitle}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
