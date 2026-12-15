"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createVehicle, updateVehicle, deleteVehicle } from "@/lib/db/vehicles";
import { validateVehicleForm } from "@/lib/validation/vehicle";
import { validateImageFile } from "@/lib/validation/media";
import { getVisionProvider } from "@/lib/providers/get-vision-provider";
import { trackEvent } from "@/lib/analytics/track";
import { isVehicleCategory } from "@/lib/vehicles/category";
import { isUnderIdentifyRateLimit, recordIdentifyAttempt } from "@/lib/vehicles/identify-rate-limit";
import { getStoreItem } from "@/lib/store/catalog";
import { listOwnedItemIds } from "@/lib/db/points";
import { getProfileByUserId } from "@/lib/db/profiles";
import type { VehicleIdentification } from "@/lib/providers/vision-provider";
import type { VehicleInsert } from "@/lib/db/vehicles";
import { joinsApprovalQueue, notifyAdminsOfNewCar } from "@/lib/admin/notify-new-car";
import { payReferralIfEarned } from "@/features/invites/pay";

export interface VehicleFormState {
  error: string | null;
}

function readVehicleFields(formData: FormData) {
  return {
    year: String(formData.get("year") ?? ""),
    make: String(formData.get("make") ?? ""),
    model: String(formData.get("model") ?? ""),
    trim: String(formData.get("trim") ?? ""),
    category: String(formData.get("category") ?? ""),
    engine: String(formData.get("engine") ?? ""),
    drivetrain: String(formData.get("drivetrain") ?? ""),
    color: String(formData.get("color") ?? ""),
    // "45,000" is how people type mileage; the validator wants digits.
    mileage: String(formData.get("mileage") ?? "").replace(/[,\s]/g, ""),
    nickname: String(formData.get("nickname") ?? ""),
    description: String(formData.get("description") ?? ""),
  };
}

function toVehicleInput(
  fields: ReturnType<typeof readVehicleFields>,
): Omit<VehicleInsert, "owner_id"> {
  return {
    year: Number(fields.year),
    make: fields.make.trim(),
    model: fields.model.trim(),
    trim: fields.trim.trim() || null,
    category: isVehicleCategory(fields.category) ? fields.category : "cars",
    engine: fields.engine.trim() || null,
    drivetrain: fields.drivetrain.trim() || null,
    color: fields.color.trim() || null,
    mileage: fields.mileage.trim() ? Number(fields.mileage) : null,
    nickname: fields.nickname.trim() || null,
    description: fields.description.trim() || null,
  };
}

export async function createVehicleAction(
  _prevState: VehicleFormState,
  formData: FormData,
): Promise<VehicleFormState> {
  const fields = readVehicleFields(formData);
  const errors = validateVehicleForm(fields);
  const firstError = Object.values(errors)[0];
  if (firstError) return { error: firstError };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };

  // The add-vehicle screen uploads the identified photo first and sends
  // its media id so it becomes the cover straight away. Only the user's
  // own image media counts; anything else is ignored, not trusted.
  let heroMediaId: string | null = null;
  const heroField = formData.get("hero_media_id");
  if (typeof heroField === "string" && heroField) {
    const { data: heroMedia } = await supabase
      .from("media")
      .select("id")
      .eq("id", heroField)
      .eq("owner_id", user.id)
      .eq("kind", "image")
      .maybeSingle();
    heroMediaId = heroMedia?.id ?? null;
  }

  let vehicle: Awaited<ReturnType<typeof createVehicle>>;
  try {
    vehicle = await createVehicle(supabase, {
      ...toVehicleInput(fields),
      owner_id: user.id,
      hero_media_id: heroMediaId,
    });
  } catch (err) {
    console.error("createVehicle failed:", err);
    return { error: "Couldn't add that vehicle. Check your connection and try again." };
  }
  await trackEvent(supabase, user.id, "vehicle_created", {
    vehicle_id: vehicle.id,
  });
  // Added with a photo, it's in the approval queue now: tell the admins.
  if (joinsApprovalQueue({ hadPhoto: false, hasPhoto: heroMediaId !== null, status: vehicle.ownership_verification_status })) {
    after(() => notifyAdminsOfNewCar(vehicle));
  }
  // Their first car is what makes an invite pay out (lib/invites/rewards).
  after(() => payReferralIfEarned(user.id));

  // With a photo, the first score is free and ready to run: land on the
  // car with the reveal already starting rather than a button to find.
  redirect(heroMediaId ? `/garage/${vehicle.id}?score=1` : `/garage/${vehicle.id}`);
}

/** Sets a car's cover photo. On the server rather than straight from the
 * browser so the moment a car gets its first photo (and so joins the
 * approval queue) is seen here and the admins get told. */
export async function setCoverPhotoAction(vehicleId: string, mediaId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };

  const [{ data: vehicle }, { data: media }] = await Promise.all([
    supabase.from("vehicles").select("*").eq("id", vehicleId).maybeSingle(),
    supabase.from("media").select("id").eq("id", mediaId).eq("owner_id", user.id).eq("kind", "image").maybeSingle(),
  ]);
  if (!vehicle || vehicle.owner_id !== user.id) return { error: "Couldn't find that car." };
  if (!media) return { error: "Couldn't use that photo. Try again." };

  try {
    await updateVehicle(supabase, vehicleId, { hero_media_id: media.id });
  } catch {
    return { error: "Couldn't save that photo. Try again." };
  }

  if (joinsApprovalQueue({ hadPhoto: vehicle.hero_media_id !== null, hasPhoto: true, status: vehicle.ownership_verification_status })) {
    after(() => notifyAdminsOfNewCar(vehicle));
  }
  revalidatePath(`/garage/${vehicleId}`);
  return { error: null };
}

export async function updateVehicleAction(
  vehicleId: string,
  _prevState: VehicleFormState,
  formData: FormData,
): Promise<VehicleFormState> {
  const fields = readVehicleFields(formData);
  const errors = validateVehicleForm(fields);
  const firstError = Object.values(errors)[0];
  if (firstError) return { error: firstError };

  const supabase = await createClient();
  try {
    await updateVehicle(supabase, vehicleId, toVehicleInput(fields));
  } catch (err) {
    // RLS refuses a car that isn't theirs; a dropped connection lands here
    // too. The form keeps what they typed either way.
    console.error("updateVehicle failed:", err);
    return { error: "Couldn't save those changes. Check your connection and try again." };
  }

  revalidatePath(`/garage/${vehicleId}`);
  redirect(`/garage/${vehicleId}`);
}

export interface IdentifyVehicleResult {
  data?: VehicleIdentification;
  error?: string;
}

export async function identifyVehicleAction(
  formData: FormData,
): Promise<IdentifyVehicleResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // This action calls a real (billed) external API and doesn't insert
  // into any table itself, so there's no RLS policy to hang auth or a
  // rate limit off of the way posts/comments/signup do — both have to
  // be enforced explicitly here instead, or this Server Action is an
  // open, unauthenticated, unlimited way to spend Gemini API budget.
  if (!user) return { error: "You must be logged in." };
  if (!(await isUnderIdentifyRateLimit(supabase, user.id))) {
    return { error: "Too many photo lookups — try again in a bit." };
  }

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a photo first." };
  }

  const validationError = validateImageFile(file);
  if (validationError) return { error: validationError };

  const provider = getVisionProvider();
  const bytes = await file.arrayBuffer();
  try {
    await recordIdentifyAttempt(supabase, user.id);
    const data = await provider.identifyVehicle(bytes, file.type);
    return { data };
  } catch (err) {
    // A provider failure (bad API response, malformed JSON, network
    // error) used to throw straight out of this server action, which
    // the client only ever saw as an unhelpful generic error — logging
    // it server-side at least makes future provider issues diagnosable
    // instead of a black box.
    console.error("identifyVehicleAction failed:", err);
    return { error: "Couldn't identify that photo. Try again." };
  }
}

export async function deleteVehicleAction(vehicleId: string): Promise<{ error: string | null }> {
  const supabase = await createClient();
  try {
    await deleteVehicle(supabase, vehicleId);
  } catch (err) {
    console.error("deleteVehicle failed:", err);
    return { error: "Couldn't delete this vehicle. Try again." };
  }
  revalidatePath("/garage");
  redirect("/garage");
}

export interface VehicleBackdropActionState {
  error: string | null;
}

/** Garage Backdrop is per-vehicle (vehicles.equipped_backdrop), not an
 * account-wide slot — buying an item still just makes it available in
 * store_items_owned same as any other cosmetic, but equipping it
 * always names which specific vehicle it applies to. Ownership of the
 * vehicle itself is enforced by RLS ("owners manage their own
 * vehicles", 0001_init.sql) on the update below, same convention
 * updateVehicleAction already relies on. */
export async function equipVehicleBackdropAction(
  vehicleId: string,
  itemId: string | null,
): Promise<VehicleBackdropActionState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };

  if (itemId) {
    const item = getStoreItem(itemId);
    if (!item || item.category !== "garage_backdrop") return { error: "Invalid item." };

    if (item.founderOnly) {
      const profile = await getProfileByUserId(supabase, user.id);
      if (!profile?.is_founder) return { error: "That item isn't available." };
    }

    const owned = await listOwnedItemIds(supabase, user.id);
    if (!owned.has(itemId)) return { error: "You don't own this item." };
  }

  try {
    await updateVehicle(supabase, vehicleId, { equipped_backdrop: itemId });
    revalidatePath("/garage");
    revalidatePath("/garage/customize");
  } catch (err) {
    console.error("equipVehicleBackdropAction failed:", err);
    return { error: "Couldn't update that vehicle's backdrop. Try again." };
  }

  return { error: null };
}
