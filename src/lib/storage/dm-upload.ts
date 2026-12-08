import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { checkImage } from "@/features/moderation/check-image";
import { compressImageIfNeeded } from "@/lib/validation/compress-image";
import { ModerationRejectedError, UploadFailedError } from "@/lib/storage/upload-errors";
import { DM_MEDIA_BUCKET } from "@/lib/messages/attachment";

// A DM photo is seen at chat size and full screen on a phone, never
// printed: 1.5MB keeps it sharp and keeps storage egress down.
const DM_PHOTO_BYTES = 1.5 * 1024 * 1024;
const IMMUTABLE_CACHE_CONTROL = "31536000";

async function put(
  supabase: SupabaseClient<Database>,
  path: string,
  body: Blob,
  contentType: string,
  failMessage: string,
): Promise<void> {
  const { error } = await supabase.storage
    .from(DM_MEDIA_BUCKET)
    .upload(path, body, { contentType, cacheControl: IMMUTABLE_CACHE_CONTROL });
  if (error) {
    console.error("dm upload failed:", error);
    throw new UploadFailedError(failMessage);
  }
}

function imageSize(file: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new UploadFailedError("Couldn't read that photo."));
    };
    img.src = url;
  });
}

/** Shrinks, screens (the same automated check as everything else people
 * can see, failing closed) and uploads a DM photo into the private
 * dm-media bucket. Nothing reaches storage if the check refuses it. */
export async function uploadDmPhoto(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  userId: string,
  picked: File,
): Promise<{ path: string; width: number; height: number }> {
  const file = await compressImageIfNeeded(picked, DM_PHOTO_BYTES);
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new UploadFailedError("That photo format isn't supported.");
  }

  let check;
  try {
    check = await checkImage(file);
  } catch {
    throw new UploadFailedError("We couldn't check that photo just now. Check your connection and try again.");
  }
  if (!check.allowed) {
    if (check.unavailable) throw new UploadFailedError(check.reason ?? "We couldn't check that photo just now. Try again in a moment.");
    throw new ModerationRejectedError(check.reason ?? "That photo doesn't meet our community guidelines.");
  }

  const size = await imageSize(file);
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${extension}`;
  await put(supabase, path, file, file.type, "Couldn't send that photo. Check your connection and try again.");
  return { path, ...size };
}

/** Uploads a recorded voice note into the private dm-media bucket. */
export async function uploadDmVoiceNote(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  userId: string,
  recording: Blob,
  format: { contentType: string; extension: string },
): Promise<{ path: string }> {
  const path = `${conversationId}/${userId}/${crypto.randomUUID()}.${format.extension}`;
  await put(supabase, path, recording, format.contentType, "Couldn't send that voice message. Check your connection and try again.");
  return { path };
}
