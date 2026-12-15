"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { PinIcon, StarIcon, GemIcon } from "@/components/ui/icons";
import { formatDistance } from "@/lib/geo/distance";
import { getShopCategory } from "@/lib/shops/categories";
import { SHOP_PROMOTION_TIERS, type ShopPromotionTier } from "@/lib/db/shop-promotions";
import { RANK_TEXT_COLORS } from "@/lib/rating/rank";
import {
  recordShopPromotionImpressionAction,
  recordShopPromotionClickAction,
} from "@/features/shops/actions";
import type { ShopCategoryId } from "@/lib/providers/places-provider";
import { shopStockPhoto } from "@/lib/stock-photos";
import type { ShopResult } from "@/features/shops/actions";

// Same silver/gold/diamond palette as components/ui/tier-picker.tsx —
// reused for color only, no functional link to the rank system.
const TIER_METAL_COLORS: Record<ShopPromotionTier, string> = {
  standard: RANK_TEXT_COLORS.silver,
  featured: RANK_TEXT_COLORS.gold,
  diamond: RANK_TEXT_COLORS.diamond,
};

export function ShopCard({
  shop,
  category,
  distanceMiles,
}: {
  shop: ShopResult;
  category: ShopCategoryId;
  distanceMiles: number | null;
}) {
  const { label: categoryLabel } = getShopCategory(category);
  const containerRef = useRef<HTMLDivElement>(null);
  const hasRecordedImpression = useRef(false);
  const promotionTier = shop.promotionTier;
  const router = useRouter();

  // Impressions only matter for a promoted shop — an un-promoted card has
  // no spend behind it to measure. Same threshold/pattern as
  // sponsored-slide.tsx's ad impression tracking.
  useEffect(() => {
    if (!promotionTier) return;
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          entry.intersectionRatio > 0.6 &&
          !hasRecordedImpression.current
        ) {
          hasRecordedImpression.current = true;
          recordShopPromotionImpressionAction(shop.placeId);
        }
      },
      { threshold: [0, 0.6, 1] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [promotionTier, shop.placeId]);

  function recordClick() {
    if (promotionTier) recordShopPromotionClickAction(shop.placeId);
  }

  return (
    // A plain div, not an <a>, because it needs a real nested link
    // (Google Maps) inside it — two <a> tags can't nest in valid HTML.
    // Tapping the card itself now opens the shop's own SORZA page (a
    // "profile visit", recorded server-side there) instead of jumping
    // straight to Maps — "Open in Google Maps" below is the fast-skip
    // path for someone who just wants directions.
    <div
      ref={containerRef}
      role="link"
      tabIndex={0}
      onClick={() => router.push(`/discover/shop/${shop.placeId}?category=${category}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(`/discover/shop/${shop.placeId}?category=${category}`);
      }}
      className="group flex cursor-pointer gap-3.5 border-b border-border py-4 outline-none transition-opacity last:border-b-0 focus-visible:rounded-[14px] focus-visible:ring-2 focus-visible:ring-foreground/40 active:opacity-70"
    >
      <span className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-[14px] bg-fill">
        {/* The shop's own picture, else a stock shot for the category
            (the shop's page labels that as such). */}
        {/* eslint-disable-next-line @next/next/no-img-element -- 64px thumbnail, next/image overhead isn't worth it here */}
        <img src={shop.pictureUrl ?? shopStockPhoto(category)} alt="" className="h-full w-full object-cover" />
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.06]" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate text-[1rem] font-semibold leading-snug">{shop.name}</span>
            {shop.promotionTier && (
              <span className="flex flex-shrink-0 items-center gap-1 text-[0.6875rem] font-bold uppercase tracking-wide" style={{ color: TIER_METAL_COLORS[shop.promotionTier] }}>
                <GemIcon className="h-2.5 w-2.5" />
                {SHOP_PROMOTION_TIERS[shop.promotionTier].label}
              </span>
            )}
          </p>
          {distanceMiles != null && (
            <span className="numeral flex-shrink-0 pt-0.5 text-[0.8125rem] font-semibold">{formatDistance(distanceMiles)}</span>
          )}
        </div>

        <div className="mt-0.5 flex items-center gap-x-1.5 overflow-hidden whitespace-nowrap text-[0.8125rem] text-muted">
          <span className="truncate">{categoryLabel}</span>
          {shop.rating != null && (
            <>
              <span aria-hidden>·</span>
              <span className="flex flex-shrink-0 items-center gap-1">
                <StarIcon className="h-3 w-3 text-foreground" />
                <span className="numeral font-semibold text-foreground">{shop.rating.toFixed(1)}</span>
                {shop.reviewCount != null && <span className="numeral">({shop.reviewCount.toLocaleString("en-US")})</span>}
              </span>
            </>
          )}
          {shop.isOpenNow != null && (
            <>
              <span aria-hidden>·</span>
              <span className={`flex-shrink-0 ${shop.isOpenNow ? "font-medium text-success" : ""}`}>{shop.isOpenNow ? "Open now" : "Closed"}</span>
            </>
          )}
        </div>

        {shop.address && <p className="mt-0.5 truncate text-[0.8125rem] text-muted">{shop.address}</p>}

        <a
          href={shop.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.stopPropagation();
            recordClick();
          }}
          className="-my-2 inline-flex min-h-11 items-center gap-1 text-[0.8125rem] font-semibold text-foreground/75 hover:text-foreground"
        >
          <PinIcon className="h-3.5 w-3.5" />
          Open in Google Maps
        </a>
      </div>
    </div>
  );
}
