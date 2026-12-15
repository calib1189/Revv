"use server";

import { revalidatePath } from "next/cache";
import { requireConfirmedUser } from "@/lib/auth/require-confirmed-user";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getPointsBalance, listOwnedItemIds } from "@/lib/db/points";
import { updateEquippedCosmetic, getProfileByUserId, type EquipCategory } from "@/lib/db/profiles";
import { getStoreItem, type StoreCategory, type StoreItem } from "@/lib/store/catalog";

/** Shared by purchaseItemAction and equipItemAction (and mirrored in
 * equipCrewItemAction / equipVehicleBackdropAction) — the UI already
 * hides a founderOnly item from anyone whose own profile isn't the
 * founder's, but a request naming the id directly still has to be
 * rejected the same way an under-priced purchase would be. */
async function assertFounderAccess(
  supabase: Awaited<ReturnType<typeof requireConfirmedUser>>["supabase"],
  userId: string,
  item: StoreItem,
): Promise<string | null> {
  if (!item.founderOnly) return null;
  const profile = await getProfileByUserId(supabase, userId);
  if (!profile?.is_founder) return "That item isn't available.";
  return null;
}

const EQUIP_CATEGORIES = new Set<StoreCategory>([
  "name_color",
  "profile_background",
  "showcase_frame",
  "vehicle_name_color",
]);

/** Narrows the store's full category union down to the ones this
 * (profile + garage nameplate) equip action actually owns — crew
 * categories go through equipCrewItemAction, and garage_backdrop goes
 * through equipVehicleBackdropAction, since both write to a different
 * table under a different authorization rule (a specific crew or a
 * specific vehicle, not the calling user's own profiles row). Typed as
 * a guard (not a plain comparison) so equipItemAction's signature can
 * stay the wide StoreCategory that store-page-content.tsx's generic
 * equipAction prop expects, matching those other actions' bound shape. */
function isEquipCategory(category: StoreCategory): category is EquipCategory {
  return EQUIP_CATEGORIES.has(category);
}

export interface StoreActionState {
  error: string | null;
}

/** The item's price is always looked up here, server-side, from the
 * deployed catalog — never trusted from whatever the client sends. A
 * request can name which item to buy, never what it costs. */
export async function purchaseItemAction(itemId: string): Promise<StoreActionState> {
  const item = getStoreItem(itemId);
  if (!item) return { error: "That item doesn't exist." };

  const { supabase, user } = await requireConfirmedUser();

  const founderError = await assertFounderAccess(supabase, user.id, item);
  if (founderError) return { error: founderError };
  // Earned with a streak, never sold, whatever the request says.
  if (item.streakOnly) return { error: "This one is only found in streak garages." };

  const owned = await listOwnedItemIds(supabase, user.id);
  if (owned.has(itemId)) return { error: "You already own this." };

  const balance = await getPointsBalance(supabase, user.id);
  if (balance < item.price) return { error: "Not enough SORZA Coins." };

  try {
    // The price above always comes from the server-side catalog, never
    // the client — but the write itself still needs the service-role
    // client, since store_items_owned's and points_ledger's insert
    // policies were dropped (0081_lock_down_points_economy.sql): a
    // client-writable "insert your own owned item" policy would let
    // anyone grant themselves any item directly via the API, bypassing
    // this action (and its price/ownership/balance checks) entirely.
    const privileged = createServiceRoleClient();
    const { error: ownedError } = await privileged
      .from("store_items_owned")
      .insert({ user_id: user.id, item_id: itemId });
    // unique (user_id, item_id): a second tap that raced the first one
    // past the owned check above. Nothing was charged for it.
    if (ownedError?.code === "23505") return { error: "You already own this." };
    if (ownedError) throw ownedError;

    const { error: ledgerError } = await privileged.from("points_ledger").insert({
      user_id: user.id,
      amount: -item.price,
      source_type: "purchase",
      source_id: itemId,
    });
    if (ledgerError) {
      // Not charged, so not owned either: take the item back rather than
      // leave it granted for free.
      await privileged.from("store_items_owned").delete().eq("user_id", user.id).eq("item_id", itemId);
      throw ledgerError;
    }
  } catch (err) {
    console.error("purchaseItemAction failed:", err);
    return { error: "Couldn't complete that purchase. Try again." };
  }

  revalidatePath("/store");
  return { error: null };
}

/** itemId: null unequips that slot. Ownership is verified here (never
 * trust that a client only sends ids it actually owns) before writing
 * anything to the public-facing profile columns. */
export async function equipItemAction(
  category: StoreCategory,
  itemId: string | null,
): Promise<StoreActionState> {
  if (!isEquipCategory(category)) return { error: "Invalid item." };

  const { supabase, user } = await requireConfirmedUser();

  if (itemId) {
    const item = getStoreItem(itemId);
    if (!item || item.category !== category) return { error: "Invalid item." };

    const founderError = await assertFounderAccess(supabase, user.id, item);
    if (founderError) return { error: founderError };

    const owned = await listOwnedItemIds(supabase, user.id);
    if (!owned.has(itemId)) return { error: "You don't own this item." };
  }

  try {
    const profile = await updateEquippedCosmetic(supabase, user.id, category, itemId);
    revalidatePath("/store");
    revalidatePath("/garage");
    revalidatePath(`/u/${profile.username}`);
  } catch (err) {
    console.error("equipItemAction failed:", err);
    return { error: "Couldn't update your equipped item. Try again." };
  }

  return { error: null };
}
