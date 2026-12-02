import type { ShopCategoryId } from "@/lib/providers/places-provider";

/** Stand-in covers for a meet or shop that has no photo of its own yet:
 * stills from Pexels clips (free for commercial use), served from
 * /public so they cost no Supabase egress. They are never the real place,
 * so wherever one shows, the UI labels it "Stock photo". */

const MEET_PHOTO_COUNT = 6;

/** The same meet always gets the same picture (so it doesn't change on
 * every render), and neighbours in a list usually differ. */
export function meetStockPhoto(meetupId: string): string {
  let hash = 0;
  for (let i = 0; i < meetupId.length; i++) hash = (hash * 31 + meetupId.charCodeAt(i)) >>> 0;
  return `/stock/meets/${(hash % MEET_PHOTO_COUNT) + 1}.jpg`;
}

export function shopStockPhoto(category: ShopCategoryId | null): string {
  return `/stock/shops/${category ?? "repair"}.jpg`;
}
