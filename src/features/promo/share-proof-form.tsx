"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { uploadImage, uploadErrorMessage } from "@/lib/storage/upload";
import { createMedia } from "@/lib/db/media";
import { validateImageFile, MAX_IMAGE_BYTES } from "@/lib/validation/media";
import { compressImageIfNeeded } from "@/lib/validation/compress-image";
import { submitShareProofAction } from "@/features/promo/share-bonus-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CloseIcon } from "@/components/ui/icons";

/** Pick a screenshot of the post, optionally paste its link, send. The
 * screenshot uploads only on Send, so a picked-then-changed photo never
 * leaves a stray file. Admin-reviewed, so no automated moderation. */
export function ShareProofForm({ userId }: { userId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  // The picked file and a local URL to preview it, freed when replaced.
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const file = picked?.file ?? null;
  const preview = picked?.url ?? null;
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [, startTransition] = useTransition();

  useEffect(() => () => {
    if (picked) URL.revokeObjectURL(picked.url);
  }, [picked]);

  function choose(next: File | null) {
    setPicked(next ? { file: next, url: URL.createObjectURL(next) } : null);
  }

  async function pick(raw: File) {
    const compressed = await compressImageIfNeeded(raw, MAX_IMAGE_BYTES).catch(() => raw);
    const fileError = validateImageFile(compressed);
    if (fileError) return setError(fileError);
    setError(null);
    choose(compressed);
  }

  async function send() {
    if (!file) return setError("Add a screenshot of your post.");
    setError(null);
    setSending(true);
    try {
      const supabase = createClient();
      const uploaded = await uploadImage(supabase, userId, file);
      const media = await createMedia(supabase, {
        owner_id: userId,
        storage_path: uploaded.storagePath,
        kind: "image",
        width: uploaded.width,
        height: uploaded.height,
      });
      const result = await submitShareProofAction(media.id, link);
      if (result.error) {
        setError(result.error);
        setSending(false);
        return;
      }
      startTransition(() => router.refresh());
    } catch (err) {
      setError(uploadErrorMessage(err, "Couldn't upload that. Try again."));
      setSending(false);
    }
  }

  return (
    <div className="glass-raised elev-1 flex flex-col gap-5 rounded-[22px] p-5">
      <div>
        <Label>Screenshot of your post</Label>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void pick(f);
          }}
        />
        {preview ? (
          <div className="relative overflow-hidden rounded-[16px] bg-black">
            {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a picked file */}
            <img src={preview} alt="Your screenshot" className="mx-auto max-h-[22rem] w-auto object-contain" />
            <button
              type="button"
              onClick={() => choose(null)}
              disabled={sending}
              aria-label="Remove screenshot"
              className="pressable absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/15"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="pressable flex h-36 w-full flex-col items-center justify-center gap-1 rounded-[16px] border border-dashed border-border text-center"
          >
            <span className="text-[0.9375rem] font-semibold">Add screenshot</span>
            <span className="text-[0.8125rem] text-muted">Show the post and your account name</span>
          </button>
        )}
      </div>

      <div>
        <Label htmlFor="share-link">Link to the post (optional)</Label>
        <Input
          id="share-link"
          type="url"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          placeholder="tiktok.com/@you/video/…"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          disabled={sending}
        />
      </div>

      {error && (
        <p role="alert" className="text-[0.875rem] text-danger">
          {error}
        </p>
      )}

      <Button onClick={send} disabled={sending || !file} className="h-12 w-full text-[1rem] font-semibold">
        {sending ? "Sending…" : "Send for review"}
      </Button>
    </div>
  );
}
