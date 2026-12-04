"use client";

import { useState } from "react";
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
export function CreateMenu() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <div className="flex w-[4.5rem] flex-shrink-0 items-center justify-center">
      <button
        type="button"
        aria-label="Create"
        onClick={() => setIsOpen(true)}
        // Sits in the same 4.5rem column every other tab uses so the
        // row stays evenly spaced. A wide white key with the accent
        // showing just past its left and right edges: two accent plates
        // behind it, nudged out a few pixels each way, so the colour
        // reads as a clean outline rather than filling the button.
        className="relative my-auto h-8 w-[2.875rem] transition-transform duration-150 ease-[var(--ease-ios)] active:scale-90"
      >
        <span aria-hidden className="absolute inset-0 -translate-x-[3px] rounded-[0.625rem] bg-accent" />
        <span aria-hidden className="absolute inset-0 translate-x-[3px] rounded-[0.625rem] bg-accent" />
        <span className="relative flex h-full w-full items-center justify-center rounded-[0.625rem] bg-[#1c1c1f] text-black">
          <PlusIcon className="h-[1.25rem] w-[1.25rem]" strokeWidth={2.75} />
        </span>
      </button>
      </div>

      {/* Portalled to <body>: this button lives inside the bottom tab bar,
          whose backdrop-filter makes it the containing block and stacking
          context for anything "fixed" inside it. Rendered in place, the
          sheet's backdrop only covered the tab bar's own strip and its z-30
          only counted within the bar's z-10 — so the page stayed undimmed
          and anything layered above the bar (the profile's Posts / Garage /
          Awards tabs) drew straight through the sheet. */}
      {isOpen && createPortal(
        <div className="fixed inset-0 z-[80] flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-black/60"
          />
          <div className="glass-raised relative z-10 w-full max-w-lg rounded-t-[2rem] p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/15" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Create</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setIsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:text-foreground"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              {ITEMS.map(({ href, label, subtitle, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center gap-3.5 rounded-2xl p-3 transition-colors hover:bg-white/[0.06]"
                >
                  <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="block truncate text-xs text-muted">{subtitle}</span>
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
