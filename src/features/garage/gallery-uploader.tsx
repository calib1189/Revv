"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadImage, uploadErrorMessage } from "@/lib/storage/upload";
import { createMedia } from "@/lib/db/media";
import { addVehicleMedia } from "@/lib/db/vehicle-media";
import { validateImageFile, MAX_IMAGE_BYTES } from "@/lib/validation/media";
import { compressImageIfNeeded } from "@/lib/validation/compress-image";
import { Button } from "@/components/ui/button";

export function GalleryUploader({
  vehicleId,
  userId,
  nextPosition,
}: {
  vehicleId: string;
  userId: string;
  nextPosition: number;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  async function handleFiles(files: FileList) {
    setError(null);
    setIsUploading(true);
    let added = 0;
    try {
      const supabase = createClient();
      let position = nextPosition;

      for (const rawFile of Array.from(files)) {
        const file = await compressImageIfNeeded(rawFile, MAX_IMAGE_BYTES);
        const validationError = validateImageFile(file);
        if (validationError) {
          setError(validationError);
          continue;
        }
        const uploaded = await uploadImage(supabase, userId, file, { moderate: true });
        const media = await createMedia(supabase, {
          owner_id: userId,
          storage_path: uploaded.storagePath,
          kind: "image",
          width: uploaded.width,
          height: uploaded.height,
        });
        await addVehicleMedia(supabase, vehicleId, media.id, position);
        position += 1;
        added += 1;
      }
    } catch (err) {
      setError(uploadErrorMessage(err, "Couldn't upload one of those photos. Try again."));
    } finally {
      setIsUploading(false);
      // Whatever made it up shows, even when a later photo failed.
      if (added > 0) router.refresh();
    }
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <Button
        type="button"
        variant="secondary"
        disabled={isUploading}
        onClick={() => inputRef.current?.click()}
        className="h-9 px-4 py-0 text-[0.8125rem] font-semibold"
      >
        {isUploading ? "Uploading…" : "Add"}
      </Button>
      {error && (
        <p role="alert" className="mt-2 max-w-[14rem] text-right text-[0.8125rem] leading-snug text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
