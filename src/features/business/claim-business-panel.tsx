"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PinIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { searchShopsByQueryAction, type ShopResult } from "@/features/shops/actions";
import { claimBusinessProfileAction } from "@/features/business/actions";
import { Callout } from "@/components/ui/callout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

/** "Claim a business" — the same free-text Places lookup as "Promote your
 * shop" (promote-shop-panel.tsx), just ending in a free claim instead of a
 * paid promotion. Self-contained geolocation (create-meetup-form.tsx's
 * pattern) rather than a coords prop, since this has no parent that
 * already owns a location request the way the Discover header does for
 * promoting. */
export function ClaimBusinessPanel({ onClose }: { onClose: () => void }) {
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<"idle" | "loading" | "denied">("idle");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShopResult[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShopResult | null>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const router = useRouter();

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("denied");
      return;
    }
    setLocationStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocationStatus("idle");
      },
      () => setLocationStatus("denied"),
      { timeout: 8000 },
    );
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (!coords) {
      setSearchError("Turn on location first so results can be matched near you.");
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setResults(null);
    setSelected(null);
    try {
      const response = await searchShopsByQueryAction({ lat: coords.lat, lng: coords.lng, query: trimmed });
      if (response.failed) {
        setSearchError("Business search isn't answering right now. Try again in a little while.");
        return;
      }
      if (response.isMock) {
        setSearchError("Business lookup isn't set up yet. Check back soon.");
        return;
      }
      if (response.rateLimited) {
        setSearchError("You've searched a lot just now. Give it a few minutes and try again.");
        return;
      }
      setResults(response.shops);
    } catch {
      setSearchError("Couldn't search. Try again.");
    } finally {
      setIsSearching(false);
    }
  }

  async function handleClaim() {
    if (!selected) return;
    setClaimError(null);
    setIsClaiming(true);
    // Stays busy while the editor opens, so a second tap can't claim again.
    let leaving = false;
    try {
      const result = await claimBusinessProfileAction({
        placeId: selected.placeId,
        placeName: selected.name,
        placeAddress: selected.address || null,
      });
      if (result.error || !result.businessProfileId) {
        setClaimError(result.error ?? "Couldn't claim that business. Try again.");
        return;
      }
      leaving = true;
      router.push(`/settings/business/${result.businessProfileId}`);
    } catch {
      setClaimError("Couldn't claim that business. Try again.");
    } finally {
      if (!leaving) setIsClaiming(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Claim a business">
      {!coords ? (
        <div className="mb-4">
          <p className="mb-3 px-1 text-[0.8125rem] leading-relaxed text-muted">
            Find your business by name. Your location keeps the results to places near you.
          </p>
          <Button
            type="button"
            variant="secondary"
            className="h-12 w-full text-[0.9375rem] font-semibold"
            onClick={handleUseLocation}
            disabled={locationStatus === "loading"}
          >
            {locationStatus === "loading" ? "Getting location…" : "Use my current location"}
          </Button>
          {locationStatus === "denied" && (
            <p role="alert" className="mt-2 px-1 text-[0.8125rem] text-danger">
              Couldn&apos;t get your location. Turn it on and try again.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSearch} className="mb-4 flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Your business's name"
            aria-label="Your business's name"
            enterKeyHint="search"
            className="flex-1"
          />
          <Button type="submit" disabled={isSearching || !query.trim()} className="flex-shrink-0 px-5">
            {isSearching ? <Spinner className="h-4 w-4" /> : "Search"}
          </Button>
        </form>
      )}

      {searchError && <Callout tone="danger">{searchError}</Callout>}

      {results !== null && results.length === 0 && !searchError && (
        <p className="px-1 text-[0.875rem] text-muted">No matches. Try the name as it&apos;s written on the sign.</p>
      )}

      {results && results.length > 0 && (
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Your business">
          {results.map((shop) => {
            const isSelected = selected?.placeId === shop.placeId;
            return (
              <button
                key={shop.placeId}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelected(shop)}
                className={`pressable flex flex-col gap-1 rounded-[16px] px-4 py-3 text-left ring-1 transition-colors ${
                  isSelected ? "bg-accent/10 ring-accent" : "bg-foreground/[0.03] ring-border"
                }`}
              >
                <span className="truncate text-[0.9375rem] font-semibold">{shop.name}</span>
                {shop.address && (
                  <span className="flex min-w-0 items-center gap-1 text-[0.75rem] text-muted">
                    <PinIcon className="h-3 w-3 flex-shrink-0" />
                    <span className="truncate">{shop.address}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        // Pinned to the bottom of the sheet while the results scroll.
        <div
          className="sticky bottom-0 -mx-5 mt-4 flex flex-col gap-2 border-t border-border px-5 pb-1 pt-4"
          style={{ background: "var(--glass-solid-raised)" }}
        >
          {claimError && <Callout tone="danger">{claimError}</Callout>}
          <Button type="button" onClick={handleClaim} disabled={isClaiming} className="h-12 w-full text-[0.9375rem] font-semibold">
            <span className="truncate">{isClaiming ? "Claiming…" : `Claim ${selected.name}`}</span>
          </Button>
          <p className="text-center text-[0.75rem] text-muted">
            You&apos;ll verify you run this business before your changes go live.
          </p>
        </div>
      )}
    </Sheet>
  );
}
