"use client";

import { OsmCredit } from "@/features/shops/osm-credit";
import { useEffect, useMemo, useState } from "react";
import { ShopCard } from "@/features/shops/shop-card";
import { PromoteShopPanel } from "@/features/shops/promote-shop-panel";
import { MyPromotionsPanel } from "@/features/shops/my-promotions-panel";
import {
  searchNearbyShopsAction,
  searchShopsInLocationTextAction,
  type ShopResult,
} from "@/features/shops/actions";
import { SHOP_CATEGORIES, getShopCategory } from "@/lib/shops/categories";
import { SHOP_PROMOTION_TIER_RANK } from "@/lib/db/shop-promotions";
import { haversineMiles } from "@/lib/geo/distance";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ShopCategoryId } from "@/lib/providers/places-provider";

type LocationState =
  | { status: "loading" }
  | { status: "ready"; coords: { lat: number; lng: number } }
  | { status: "denied" }
  /** A typed-in city/zip/address instead of geolocation — see
   * searchShopsInLocationTextAction. No coordinates, so results carry no
   * distance and can't be sorted by it. */
  | { status: "manual"; text: string };

export function ShopsBrowser() {
  const [location, setLocation] = useState<LocationState>({ status: "loading" });
  const [locationInput, setLocationInput] = useState("");
  const [category, setCategory] = useState<ShopCategoryId>(SHOP_CATEGORIES[0].id);
  const [shops, setShops] = useState<ShopResult[] | null>(null);
  const [isMock, setIsMock] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPromotePanelOpen, setIsPromotePanelOpen] = useState(false);
  const [isMyPromotionsPanelOpen, setIsMyPromotionsPanelOpen] = useState(false);
  // Bumped by "Try again" to run the same search once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!navigator.geolocation) {
      // Deferred to a microtask rather than called directly in the effect
      // body — same value either way, but avoids a synchronous setState
      // during the render-commit phase (same reasoning as
      // meetups-list.tsx's identical case).
      Promise.resolve().then(() => setLocation({ status: "denied" }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          status: "ready",
          coords: { lat: position.coords.latitude, lng: position.coords.longitude },
        });
      },
      () => setLocation({ status: "denied" }),
      { timeout: 8000 },
    );
  }, []);

  useEffect(() => {
    if (location.status !== "ready" && location.status !== "manual") return;
    let cancelled = false;
    // Same microtask-deferral reasoning as above — resets to a loading
    // state for the new category/location before the fetch below
    // resolves, without setState synchronously in the effect body itself.
    Promise.resolve().then(() => {
      if (cancelled) return;
      setShops(null);
      setError(null);
      setIsRateLimited(false);
    });
    const search =
      location.status === "ready"
        ? searchNearbyShopsAction({ lat: location.coords.lat, lng: location.coords.lng, category })
        : searchShopsInLocationTextAction({ locationText: location.text, category });
    search
      .then((response) => {
        if (cancelled) return;
        if (response.failed) {
          setError("Shops can't load right now. Try again in a little while.");
          return;
        }
        setIsMock(response.isMock);
        setIsRateLimited(response.rateLimited);
        setShops(response.shops);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load shops. Try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [location, category, attempt]);

  const sorted = useMemo(() => {
    if (!shops) return [];
    return [...shops].sort((a, b) => {
      // Diamond, then Gold, then Silver, then everything else, always
      // ahead of distance — searchNearbyShopsAction already returns them
      // in this order, but re-sorting by pure distance below would
      // destroy that grouping if this comparator didn't check it first.
      const rankA = a.promotionTier ? SHOP_PROMOTION_TIER_RANK[a.promotionTier] : 0;
      const rankB = b.promotionTier ? SHOP_PROMOTION_TIER_RANK[b.promotionTier] : 0;
      if (rankA !== rankB) return rankB - rankA;

      if (location.status !== "ready") return 0;
      const { coords } = location;
      return (
        haversineMiles(coords, { lat: a.lat, lng: a.lng }) -
        haversineMiles(coords, { lat: b.lat, lng: b.lng })
      );
    });
  }, [shops, location]);

  function distanceFor(shop: ShopResult): number | null {
    if (location.status !== "ready") return null;
    return haversineMiles(location.coords, { lat: shop.lat, lng: shop.lng });
  }

  const categoryLabel = getShopCategory(category).label;

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16 pt-7 sm:px-6">
      <div className="mb-4 px-1">
        <h2 className="text-[1.375rem] font-bold tracking-[-0.02em]">Shops near you</h2>
        <p className="mt-0.5 text-[0.875rem] text-muted">Mechanics, tint, body work. Real local shops.</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setIsPromotePanelOpen(true)}
            className="pressable flex h-9 items-center rounded-full px-4 text-[0.8125rem] font-semibold text-accent"
            style={{ background: "var(--segment-track)" }}
          >
            Promote your shop
          </button>
          <button
            type="button"
            onClick={() => setIsMyPromotionsPanelOpen(true)}
            className="pressable flex h-9 items-center rounded-full px-4 text-[0.8125rem] font-semibold text-foreground/80"
            style={{ background: "var(--segment-track)" }}
          >
            My promotions
          </button>
        </div>
      </div>

      {isPromotePanelOpen && (
        <PromoteShopPanel
          coords={location.status === "ready" ? location.coords : null}
          onClose={() => setIsPromotePanelOpen(false)}
        />
      )}

      {isMyPromotionsPanelOpen && (
        <MyPromotionsPanel onClose={() => setIsMyPromotionsPanelOpen(false)} />
      )}

      <div className="no-scrollbar fade-edge-r -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {SHOP_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            aria-pressed={category === c.id}
            className={`pressable flex h-9 flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[0.8125rem] font-semibold transition-colors ${
              category === c.id ? "bg-foreground text-background" : "text-foreground/80"
            }`}
            style={category === c.id ? undefined : { background: "var(--segment-track)" }}
          >
            <c.icon className="h-3.5 w-3.5" />
            {c.label}
          </button>
        ))}
      </div>

      {location.status === "loading" && <p className="px-1 text-[0.875rem] text-muted">Finding your location…</p>}

      {location.status === "denied" && (
        <div className="glass-raised elev-1 flex flex-col items-center gap-3 rounded-[28px] px-6 py-10 text-center">
          <p className="text-[1.0625rem] font-semibold">Turn on location to see shops near you</p>
          <p className="max-w-xs text-[0.875rem] text-muted">
            SORZA needs your location to find local shops — check your device or browser settings.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = locationInput.trim();
              if (trimmed) setLocation({ status: "manual", text: trimmed });
            }}
            className="mt-2 flex w-full max-w-xs items-center gap-2"
          >
            <Input
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="City or zip code"
              aria-label="City or zip code"
            />
            <Button type="submit" className="flex-shrink-0 px-4 py-2.5 text-sm" disabled={!locationInput.trim()}>
              Search
            </Button>
          </form>
        </div>
      )}

      {location.status === "manual" && (
        <p className="mb-4 flex items-center justify-between gap-3 text-xs text-muted">
          <span>
            Showing results near <span className="font-medium text-foreground">{location.text}</span> — not sorted
            by distance.
          </span>
          <button
            type="button"
            onClick={() => setLocation({ status: "denied" })}
            className="flex-shrink-0 underline underline-offset-2 hover:text-foreground"
          >
            Change
          </button>
        </p>
      )}

      {(location.status === "ready" || location.status === "manual") && (
        <>
          {error && (
            <EmptyState
              card
              title="Shops didn't load"
              body={error}
              action={
                <Button variant="secondary" className="h-11 px-6" onClick={() => setAttempt((n) => n + 1)}>
                  Try again
                </Button>
              }
            />
          )}

          {!error && isMock && (
            <EmptyState card title="Shops aren't set up yet" body="Shop search is switched off here. Check back soon." />
          )}

          {!isMock && !error && shops === null && (
            <div className="flex flex-col" aria-busy="true" aria-label="Loading shops">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-3.5 border-b border-border py-4 last:border-b-0">
                  <div className="h-16 w-16 flex-shrink-0 animate-pulse rounded-[14px] bg-surface" />
                  <div className="flex flex-1 flex-col gap-2 pt-1">
                    <div className="h-4 w-3/5 animate-pulse rounded-full bg-surface" />
                    <div className="h-3 w-4/5 animate-pulse rounded-full bg-surface" />
                    <div className="h-3 w-2/5 animate-pulse rounded-full bg-surface" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isMock && !error && shops !== null && shops.length === 0 && isRateLimited && (
            <EmptyState
              card
              title="You've searched a lot just now"
              body="Give it a few minutes and try again. It doesn't mean there are no shops nearby."
            />
          )}

          {!isMock && !error && shops !== null && shops.length === 0 && !isRateLimited && (
            <EmptyState card title={`No ${categoryLabel.toLowerCase()} nearby`} body="Try a different category." />
          )}

          {!isMock && shops !== null && shops.length > 0 && (
            <div className="flex flex-col">
              {sorted.map((shop) => (
                <ShopCard
                  key={shop.placeId}
                  shop={shop}
                  category={category}
                  distanceMiles={distanceFor(shop)}
                />
              ))}
              <OsmCredit />
            </div>
          )}
        </>
      )}
    </div>
  );
}
