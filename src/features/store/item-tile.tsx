import type { StoreCategory, StoreItem } from "@/lib/store/catalog";
import { LookPreview, type Look, type LookScope, type PreviewMedia } from "@/features/store/look-preview";

/** Which of the three visual treatments a category's items use — every
 * shop's categories fall into one of these, whether it's a profile
 * name, a garage nameplate, or a crew name (same for backgrounds/
 * banners and frames), so one ItemTile handles every shop. */
export const CATEGORY_KIND: Record<StoreCategory, "text" | "background" | "ring"> = {
  name_color: "text",
  vehicle_name_color: "text",
  crew_name_color: "text",
  profile_background: "background",
  garage_backdrop: "background",
  crew_banner: "background",
  showcase_frame: "ring",
  crew_frame: "ring",
};

const CREW_CATEGORIES = new Set<StoreCategory>(["crew_name_color", "crew_banner", "crew_frame"]);

/** Where a cosmetic is worn: the profile, the car, or the crew. */
export function scopeOf(category: StoreCategory): LookScope {
  if (CREW_CATEGORIES.has(category)) return "crew";
  if (category === "vehicle_name_color" || category === "garage_backdrop") return "garage";
  return "profile";
}

/** Just this one item, in its slot, with nothing else worn. */
export function soloLook(item: StoreItem): Look {
  const kind = CATEGORY_KIND[item.category];
  return { text: kind === "text" ? item : null, background: kind === "background" ? item : null, ring: kind === "ring" ? item : null };
}

/** The item on the viewer's own profile, car or crew, by itself, so every
 * tile in the grid reads the same way and compares fairly. */
export function ItemTile({ item, previewLabel, media }: { item: StoreItem; previewLabel: string; media: PreviewMedia }) {
  return <LookPreview scope={scopeOf(item.category)} label={previewLabel} look={soloLook(item)} media={media} />;
}
