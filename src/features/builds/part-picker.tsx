"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { searchParts } from "@/lib/db/parts";
import { SearchIcon } from "@/components/ui/icons";
import { PartVerificationLabel } from "@/features/builds/product-card";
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
    <section>
      <label htmlFor={inputId} className="micro-label mb-2 block px-1 text-muted">
        Catalog part
      </label>
      <input type="hidden" name="partId" value={selected?.id ?? ""} />
      <div className="overflow-hidden rounded-[16px] bg-foreground/[0.045]">
        <div className="flex min-h-[48px] items-center gap-2.5 px-3.5 focus-within:bg-foreground/[0.03]">
          <SearchIcon aria-hidden className="h-4 w-4 flex-shrink-0 text-muted" />
          <input
            id={inputId}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (selected) setSelected(null);
            }}
            placeholder="Search brand or product (optional)"
            className="min-w-0 flex-1 bg-transparent py-3 text-[0.9375rem] text-foreground placeholder:text-muted/55 focus:outline-none"
          />
          {selected && <PartVerificationLabel verified={selected.verified} />}
        </div>

        {!selected && trimmedQuery && results.length > 0 && (
          <ul className="max-h-56 overflow-y-auto border-t border-border [&>li+li]:border-t [&>li+li]:border-border">
            {results.map((part) => (
              <li key={part.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(part);
                    setResults([]);
                  }}
                  className="flex min-h-11 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-[0.875rem] transition-colors active:bg-foreground/[0.06]"
                >
                  <span className="min-w-0 truncate">
                    {part.brand} {part.product}
                  </span>
                  {/* Only verified catalog data may be called verified
                      (CLAUDE.md invariant 7). */}
                  <PartVerificationLabel verified={part.verified} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {selected && (
        <p className="mt-1.5 px-1 text-[0.75rem] leading-snug text-muted">
          {selected.verified
            ? "Its verified specs show on this mod."
            : "Its specs are unverified and show labeled that way."}
        </p>
      )}

      {!selected && trimmedQuery && hasSearched && results.length === 0 && (
        <p className="mt-1.5 px-1 text-[0.75rem] leading-snug text-muted">
          {/* No "browse the catalog" link: /parts redirects to the
              garage now, so it led nowhere. */}
          Not in the catalog yet. The mod saves with the name you typed.
        </p>
      )}

      {!selected && !trimmedQuery && (
        <p className="mt-1.5 px-1 text-[0.75rem] leading-snug text-muted">
          Link a catalog part to show its specs on this mod.
        </p>
      )}
    </section>
  );
}
