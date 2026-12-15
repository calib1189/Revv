"use client";

import { useState } from "react";
import Link from "next/link";
import { PinIcon, GemIcon } from "@/components/ui/icons";
import { Sheet } from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { searchShopsByQueryAction } from "@/features/shops/actions";
import { HANDOFF_BUTTON_CLASS, WebHandoffButton } from "@/features/auth/web-handoff-button";
import { useIsNative } from "@/lib/native/use-is-native";
import { SITE_URL } from "@/lib/site-url";
import { SHOP_PROMOTION_TIERS, type ShopPromotionTier } from "@/lib/db/shop-promotions";
import type { TierMetal } from "@/components/ui/tier-picker";
import { RANK_TEXT_COLORS } from "@/lib/rating/rank";
import { Callout } from "@/components/ui/callout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { ShopResult } from "@/features/shops/actions";

const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
const TIER_METALS: Record<ShopPromotionTier, TierMetal> = {
  standard: "silver",
  featured: "gold",
  diamond: "diamond",
};

/** "Promote your shop" — a free-text lookup instead of a Promote button
 * on every card. Someone finds their own business by name and picks it
 * from the results; searchShopsByQueryAction hits the same Places API
 * Text Search as category browsing, just with whatever they typed
 * instead of a fixed category keyword. The promoting itself (plan,
 * profile picture, payment) happens on that shop's own page — see
 * PromoteThisShop — so this only gets them there. */
export function PromoteShopPanel({
  coords,
  onClose,
}: {
  coords: { lat: number; lng: number } | null;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ShopResult[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ShopResult | null>(null);
  const isNative = useIsNative();

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    if (!coords) {
      setSearchError(
        "Turn on location first so results can be matched near you.",
      );
      return;
    }

    setIsSearching(true);
    setSearchError(null);
    setResults(null);
    setSelected(null);
    try {
      const response = await searchShopsByQueryAction({
        lat: coords.lat,
        lng: coords.lng,
        query: trimmed,
      });
      if (response.failed) {
        setSearchError("Shop search isn't answering right now. Try again in a little while.");
        return;
      }
      if (response.isMock) {
        setSearchError("Shop lookup isn't set up yet. Check back soon.");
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

  return (
    <Sheet open onClose={onClose} title="Promote your shop">
      <form onSubmit={handleSearch} className="mb-4 flex gap-2">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Your shop's name"
          aria-label="Your shop's name"
          enterKeyHint="search"
          className="flex-1"
        />
        <Button type="submit" disabled={isSearching || !query.trim()} className="flex-shrink-0 px-5">
          {isSearching ? <Spinner className="h-4 w-4" /> : "Search"}
        </Button>
      </form>

      {searchError && <Callout tone="danger">{searchError}</Callout>}

      {!searchError && results === null && !isSearching && (
        <p className="px-1 text-[0.8125rem] leading-relaxed text-muted">
          Find your business by name, then pick a plan on its page.
        </p>
      )}

      {results !== null && results.length === 0 && !searchError && (
        <p className="px-1 text-[0.875rem] text-muted">No matches. Try the name as it&apos;s written on the sign.</p>
      )}

      {results && results.length > 0 && (
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Your shop">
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
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate text-[0.9375rem] font-semibold">{shop.name}</span>
                  {shop.promotionTier && (
                    <span
                      className="flex flex-shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[0.625rem] font-bold uppercase tracking-wide"
                      style={{
                        backgroundColor: `${RANK_TEXT_COLORS[TIER_METALS[shop.promotionTier]]}26`,
                        color: RANK_TEXT_COLORS[TIER_METALS[shop.promotionTier]],
                      }}
                    >
                      <GemIcon className="h-2.5 w-2.5" />
                      {SHOP_PROMOTION_TIERS[shop.promotionTier].label}
                    </span>
                  )}
                </span>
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
          {selected.promotionTier === "diamond" ? (
            <p className="text-center text-[0.875rem] text-muted">{selected.name} already has the top Diamond spot.</p>
          ) : isNative ? (
            // See createWebHandoffAction's doc comment — native never
            // shows plans, prices or a checkout. Picking the shop here is
            // the part worth keeping: the browser opens straight on that
            // shop's own page, scrolled to its Promote card.
            <WebHandoffButton
              nextPath={`/discover/shop/${encodeURIComponent(selected.placeId)}#promote`}
              label="Promote on the website"
              note={`Opens ${selected.name} on ${SITE_HOST}, already signed in.`}
            />
          ) : (
            <>
              <Link href={`/discover/shop/${encodeURIComponent(selected.placeId)}#promote`} className={`${HANDOFF_BUTTON_CLASS} w-full`}>
                Continue
              </Link>
              <p className="text-center text-[0.75rem] text-muted">Pick a plan and add a profile picture on its page.</p>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
