"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { searchParts } from "@/lib/db/parts";
import { Label } from "@/components/ui/label";
import type { Part } from "@/lib/db/parts";

export function PartPicker({
  initialPart,
  inputId = "partQuery",
}: {
  initialPart?: Part | null;
  /** Unique per form, so two open mod forms don't share one id. */
  inputId?: string;
}) {
  const [query, setQuery] = useState(
    initialPart
      ? [initialPart.brand, initialPart.product].filter(Boolean).join(" ")
      : "",
  );
  const [results, setResults] = useState<Part[]>([]);
  const [selected, setSelected] = useState<Part | null>(initialPart ?? null);
  const [hasSearched, setHasSearched] = useState(false);

  useEffect(() => {
    if (selected || !query.trim()) return;

    // A slower, older search must never overwrite a newer one's results.
    let stale = false;
    const timeout = setTimeout(async () => {
      try {
        const parts = await searchParts(createClient(), query);
        if (stale) return;
        setResults(parts);
      } catch {
        if (stale) return;
        setResults([]);
      }
      setHasSearched(true);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timeout);
    };
  }, [query, selected]);

  const trimmedQuery = query.trim();

  return (
    <div>
      <Label htmlFor={inputId}>Link a catalog part (optional)</Label>
      <input type="hidden" name="partId" value={selected?.id ?? ""} />
      <input
        id={inputId}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (selected) setSelected(null);
        }}
        placeholder="Search brand or product…"
        className="glass-inset h-12 w-full rounded-[14px] px-4 text-foreground placeholder:text-muted/60 transition-[box-shadow,border-color] focus:border-accent/70 focus:outline-none"
      />

      {/* Only verified catalog data may be called verified (CLAUDE.md
          invariant 7): an unverified part says so here too. */}
      {selected && (
        <p className="mt-1.5 text-xs text-muted">
          Linked to <span className="font-medium text-foreground">{selected.brand} {selected.product}</span>.{" "}
          {selected.verified ? "Its verified specs show on this mod." : "Its specs are unverified and show labeled that way."}
        </p>
      )}

      {!selected && trimmedQuery && results.length > 0 && (
        <ul className="glass-inset mt-1.5 max-h-52 overflow-y-auto rounded-[14px] [&>li+li]:border-t [&>li+li]:border-border">
          {results.map((part) => (
            <li key={part.id}>
              <button
                type="button"
                onClick={() => {
                  setSelected(part);
                  setResults([]);
                }}
                className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-fill"
              >
                <span className="min-w-0 truncate">
                  {part.brand} {part.product}
                </span>
                {!part.verified && <span className="flex-shrink-0 text-[11px] font-medium text-muted">Unverified</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!selected && trimmedQuery && hasSearched && results.length === 0 && (
        <p className="mt-1.5 text-xs text-muted">
          No matching parts in the catalog yet — this will save with just
          the name you typed above.{" "}
          <Link href="/parts" className="text-accent hover:underline">
            Browse the catalog
          </Link>
        </p>
      )}
    </div>
  );
}
