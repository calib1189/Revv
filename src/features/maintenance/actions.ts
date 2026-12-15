"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import {
  createMaintenanceRecord,
  updateMaintenanceRecord,
  deleteMaintenanceRecord,
} from "@/lib/db/maintenance";
import { validateMaintenanceForm } from "@/lib/validation/maintenance";
import type { MaintenanceFormErrors } from "@/lib/validation/maintenance";
import { dollarsToCents } from "@/lib/validation/build-part";

export interface MaintenanceFormState {
  error: string | null;
}

function readFields(formData: FormData) {
  return {
    kind: String(formData.get("kind") ?? ""),
    performedAt: String(formData.get("performedAt") ?? ""),
    // "45,000" and "$1,200" are how people type these; the validator
    // wants plain numbers (the mod form's money fields already allow both).
    mileage: String(formData.get("mileage") ?? "").replace(/[,\s]/g, ""),
    cost: String(formData.get("cost") ?? "").replace(/[$,\s]/g, ""),
    notes: String(formData.get("notes") ?? ""),
  };
}

function firstError(errors: MaintenanceFormErrors) {
  return Object.values(errors).find(Boolean) ?? null;
}

export async function createMaintenanceAction(
  vehicleId: string,
  _prevState: MaintenanceFormState,
  formData: FormData,
): Promise<MaintenanceFormState> {
  const fields = readFields(formData);
  const errors = validateMaintenanceForm(fields);
  const error = firstError(errors);
  if (error) return { error };

  const supabase = await createClient();
  try {
    await createMaintenanceRecord(supabase, {
      vehicle_id: vehicleId,
      kind: fields.kind.trim(),
      performed_at: fields.performedAt,
      mileage: fields.mileage.trim() ? Number(fields.mileage) : null,
      cost_cents: dollarsToCents(fields.cost),
      notes: fields.notes.trim() || null,
    });
  } catch (err) {
    console.error("createMaintenanceRecord failed:", err);
    return { error: "Couldn't add that record. Check your connection and try again." };
  }

  revalidatePath(`/garage/${vehicleId}`);
  return { error: null };
}

export async function updateMaintenanceAction(
  recordId: string,
  vehicleId: string,
  _prevState: MaintenanceFormState,
  formData: FormData,
): Promise<MaintenanceFormState> {
  const fields = readFields(formData);
  const errors = validateMaintenanceForm(fields);
  const error = firstError(errors);
  if (error) return { error };

  const supabase = await createClient();
  try {
    await updateMaintenanceRecord(supabase, recordId, {
      kind: fields.kind.trim(),
      performed_at: fields.performedAt,
      mileage: fields.mileage.trim() ? Number(fields.mileage) : null,
      cost_cents: dollarsToCents(fields.cost),
      notes: fields.notes.trim() || null,
    });
  } catch (err) {
    console.error("updateMaintenanceRecord failed:", err);
    return { error: "Couldn't save that record. Check your connection and try again." };
  }

  revalidatePath(`/garage/${vehicleId}`);
  return { error: null };
}

export async function deleteMaintenanceAction(
  recordId: string,
  vehicleId: string,
): Promise<void> {
  const supabase = await createClient();
  await deleteMaintenanceRecord(supabase, recordId);
  revalidatePath(`/garage/${vehicleId}`);
}
