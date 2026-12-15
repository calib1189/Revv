"use client";

import { Button } from "@/components/ui/button";

/** The one route-level error screen: a quiet warning glyph, a
 * plain-language title, what failed, and a way to retry. Used by every
 * error.tsx. Same anatomy as EmptyState and NotFoundState, so the three
 * read as one family. */
export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <svg
        viewBox="0 0 24 24"
        className="h-11 w-11 text-muted/80"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M12 8.5v4.5" />
        <path d="M12 16.5h.01" strokeWidth={2.25} />
        <path d="M10.3 3.9 2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      </svg>
      <h1 className="mt-5 text-balance text-[1.5rem] font-bold tracking-[-0.025em]">Something went wrong</h1>
      <p className="mt-2 text-pretty text-[0.9375rem] leading-snug text-muted">
        {message} Check your connection and try again.
      </p>
      <Button onClick={onRetry} className="mt-7 h-12 min-w-[10rem] px-7 text-[0.9375rem] font-semibold">
        Try Again
      </Button>
    </div>
  );
}
