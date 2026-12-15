"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { addMeetupMedia } from "@/lib/db/meetup-media";
import { createMedia } from "@/lib/db/media";
import { uploadImage } from "@/lib/storage/upload";
import { validateImageFile, MAX_IMAGE_BYTES } from "@/lib/validation/media";
import { compressImageIfNeeded } from "@/lib/validation/compress-image";
import { normalizeSourceUrl, validateMeetup } from "@/lib/validation/meetup";
import { repeatLabel, type MeetupRepeat } from "@/lib/meetups/recurrence";
import {
  createMeetupDraftAction,
  createMeetupCheckoutAction,
} from "@/features/meetups/actions";
import { NativeCheckoutGate } from "@/features/auth/native-checkout-gate";
import { useIsNative } from "@/lib/native/use-is-native";
import { MEETUP_TIERS, isPaidMeetupTier, type MeetupTier } from "@/lib/db/meetups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Callout } from "@/components/ui/callout";
import { PlusIcon, ChevronRightIcon, LinkIcon, CloseIcon } from "@/components/ui/icons";
import { TierPicker, type TierMetal } from "@/components/ui/tier-picker";
import type { Crew } from "@/lib/db/crews";

const MAX_PHOTOS = 5;
const TIER_ORDER: MeetupTier[] = ["free", "standard", "promoted", "diamond"];
const TIER_METALS: Record<MeetupTier, TierMetal> = {
  free: "iron",
  standard: "silver",
  promoted: "gold",
  diamond: "diamond",
};
const TIER_SUBTITLES: Record<MeetupTier, string> = {
  free: "Listed by date, like every other meet",
  standard: "Sorts above free listings",
  promoted: "Sorts above Silver listings",
  diamond: "Top-tier placement — sorts above every Gold and Silver meet",
};

interface SelectedPhoto {
  file: File;
  previewUrl: string;
}

const REPEAT_OPTIONS: { value: MeetupRepeat | ""; label: string }[] = [
  { value: "", label: "Just once" },
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every other week" },
  { value: "monthly", label: "Every month" },
];

/** The poster's own time zone, which a repeating meet's dates follow. */
function deviceTimeZone(): string | null {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}

type FormMode = "host" | "share";

export function CreateMeetupForm({ userId, crews }: { userId: string; crews: Crew[] }) {
  const [mode, setMode] = useState<FormMode | null>(null);
  const isOpen = mode !== null;
  const sharing = mode === "share";
  const [repeat, setRepeat] = useState<MeetupRepeat | "">("");
  const [startsAtInput, setStartsAtInput] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "loading" | "denied"
  >("idle");
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [tier, setTier] = useState<MeetupTier>("free");
  const [crewId, setCrewId] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const isNative = useIsNative();
  // Paying to promote still has to happen on the website (Apple requires
  // In-App Purchase for anything that buys placement inside the app — see
  // createWebHandoffAction). A free listing is not a purchase, so it runs
  // entirely in the app; only the paid tiers hand off.
  const needsWebHandoff = !sharing && isNative === true && isPaidMeetupTier(tier);
  const formRef = useRef<HTMLFormElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  // The meet an earlier try already saved before its photos or checkout
  // failed: trying again finishes that one rather than posting a copy.
  const draftRef = useRef<{ id: string; requiresPayment: boolean; photosDone: number } | null>(null);

  function resetAndClose() {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setCoords(null);
    setTier("free");
    setCrewId("");
    setRepeat("");
    setStartsAtInput("");
    setError(null);
    setSubmitted(false);
    draftRef.current = null;
    formRef.current?.reset();
    setMode(null);
  }

  async function handleSelectPhotos(files: FileList) {
    const next: SelectedPhoto[] = [...photos];
    for (const rawFile of Array.from(files)) {
      if (next.length >= MAX_PHOTOS) break;
      const file = await compressImageIfNeeded(rawFile, MAX_IMAGE_BYTES);
      const fileError = validateImageFile(file);
      if (fileError) {
        setError(fileError);
        continue;
      }
      next.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    setPhotos(next);
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      URL.revokeObjectURL(prev[index].previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  function handleUseLocation() {
    if (!navigator.geolocation) {
      setLocationStatus("denied");
      return;
    }
    setLocationStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setLocationStatus("idle");
      },
      () => setLocationStatus("denied"),
      { timeout: 8000 },
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const formData = new FormData(e.currentTarget);
    const title = String(formData.get("title") ?? "");
    const locationName = String(formData.get("locationName") ?? "");
    const startsAt = String(formData.get("startsAt") ?? "");
    const description = String(formData.get("description") ?? "").trim();

    const validationError = validateMeetup({ title, locationName, startsAt });
    if (validationError) return setError(validationError);
    const sourceUrl = sharing ? normalizeSourceUrl(String(formData.get("sourceUrl") ?? "")) : null;
    if (sharing && !sourceUrl) return setError("Add the link to where you saw the meet.");
    const timezone = deviceTimeZone();
    if (repeat && !timezone) return setError("Couldn't tell your time zone, so it can't repeat. Post it as a one-off.");

    setIsPending(true);
    // Leaving for Stripe: stays pending so a second tap can't start again.
    let leaving = false;
    try {
      let draft = draftRef.current;
      if (!draft) {
        const created = await createMeetupDraftAction({
          title,
          description,
          locationName,
          startsAt,
          lat: coords?.lat ?? null,
          lng: coords?.lng ?? null,
          tier: sharing ? "free" : tier,
          crewId: sharing ? null : crewId || null,
          repeat: repeat || null,
          timezone,
          sharedSourceUrl: sourceUrl,
        });
        if (created.error || !created.meetupId) {
          setError(created.error ?? "Couldn't create that meetup. Try again.");
          return;
        }
        draft = { id: created.meetupId, requiresPayment: Boolean(created.requiresPayment), photosDone: 0 };
        draftRef.current = draft;
      }
      const meetupId = draft.id;

      const supabase = createClient();
      for (const photo of photos.slice(draft.photosDone)) {
        const uploaded = await uploadImage(supabase, userId, photo.file);
        const media = await createMedia(supabase, {
          owner_id: userId,
          storage_path: uploaded.storagePath,
          kind: "image",
          width: uploaded.width,
          height: uploaded.height,
        });
        await addMeetupMedia(supabase, meetupId, media.id, draft.photosDone);
        draft.photosDone += 1;
      }

      // A free listing is already sitting in the admin review queue — it
      // has no checkout to start, and sending it to one would be the bug
      // this whole tier exists to remove.
      if (!draft.requiresPayment) {
        draftRef.current = null;
        setSubmitted(true);
        return;
      }

      const checkout = await createMeetupCheckoutAction({ meetupId });
      if (checkout.error || !checkout.url) {
        setError(checkout.error ?? "Couldn't start checkout. Try again.");
        return;
      }
      leaving = true;
      window.location.href = checkout.url;
    } catch {
      setError(
        draftRef.current
          ? "Your meet was saved, but a photo didn't upload. Try again to finish it."
          : "Couldn't create that meetup. Try again.",
      );
    } finally {
      if (!leaving) setIsPending(false);
    }
  }

  if (submitted) {
    return (
      <div className="glass-raised elev-1 flex flex-col items-center gap-2 rounded-[22px] p-6 text-center">
        <p className="text-[0.9375rem] font-semibold">Sent for review</p>
        <p className="max-w-xs text-[0.8125rem] text-muted">
          {sharing
            ? "Thanks for sharing it. An admin checks every meet before it goes live, and it shows up in Discover once it's approved."
            : "An admin checks every meet before it goes live. Yours shows up in Discover once it's approved. You can follow it under My meets."}
        </p>
        <button
          type="button"
          onClick={resetAndClose}
          className="mt-1 text-[0.8125rem] font-semibold text-accent"
        >
          Done
        </button>
      </div>
    );
  }

  if (!isOpen) {
    return (
      <div className="glass-raised elev-1 overflow-hidden rounded-[22px]">
        <button
          type="button"
          onClick={() => setMode("host")}
          className="pressable flex w-full items-center gap-3.5 p-4 text-left"
        >
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
            <PlusIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">Host a meet</span>
            <span className="block text-[0.8125rem] text-muted">Post a cars &amp; coffee, cruise, or track day</span>
          </span>
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
        </button>
        <div className="ml-[4.375rem] h-px bg-border" />
        <button
          type="button"
          onClick={() => setMode("share")}
          className="pressable flex w-full items-center gap-3.5 p-4 text-left"
        >
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-fill text-foreground">
            <LinkIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">Share a meet you saw</span>
            <span className="block text-[0.8125rem] text-muted">Saw one on Instagram or Facebook? Add it here</span>
          </span>
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
        </button>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      className="glass-raised elev-1 flex flex-col gap-4 rounded-[22px] p-5"
    >
        {error && <Callout tone="danger">{error}</Callout>}

        {sharing && (
          <div>
            <p className="mb-3 text-[0.8125rem] text-muted">
              It&apos;ll show as shared by you, with a link to the original post, so people know who&apos;s running it.
            </p>
            <Label htmlFor="meetup-source">Link to the post</Label>
            <Input
              id="meetup-source"
              name="sourceUrl"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="instagram.com/p/..."
              required
              maxLength={500}
            />
          </div>
        )}

        <div>
          <Label htmlFor="meetup-title">Title</Label>
          <Input
            id="meetup-title"
            name="title"
            placeholder="Cars & Coffee"
            required
            maxLength={120}
          />
        </div>

        <div>
          <Label htmlFor="meetup-location">Location</Label>
          <Input
            id="meetup-location"
            name="locationName"
            placeholder="Main St parking lot"
            required
            maxLength={200}
          />
        </div>

        <div>
          <Label htmlFor="meetup-starts-at">Date & time</Label>
          <Input
            id="meetup-starts-at"
            name="startsAt"
            type="datetime-local"
            required
            value={startsAtInput}
            onChange={(e) => setStartsAtInput(e.target.value)}
          />
        </div>

        <div>
          <Label htmlFor="meetup-repeat">Repeats</Label>
          <select
            id="meetup-repeat"
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as MeetupRepeat | "")}
            className="glass-inset w-full rounded-[14px] px-4 py-3 text-foreground transition-[box-shadow,border-color] focus:border-accent/70 focus:outline-none"
          >
            {REPEAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {repeat && (
            <p className="mt-1.5 text-xs text-muted">
              {startsAtInput && !Number.isNaN(Date.parse(startsAtInput))
                ? `${repeatLabel(new Date(startsAtInput).toISOString(), repeat, deviceTimeZone())}. It moves to the next date by itself after each one.`
                : "Pick the first date above. It moves to the next date by itself after each one."}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="meetup-description">Description (optional)</Label>
          <textarea
            id="meetup-description"
            name="description"
            rows={3}
            maxLength={2000}
            placeholder="Anything people should know before showing up"
            className="glass-inset w-full rounded-[14px] px-4 py-3 text-foreground placeholder:text-muted/60 transition-[box-shadow,border-color] focus:border-accent/70 focus:outline-none"
          />
        </div>

        <div>
          <Label>Photos (optional)</Label>
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleSelectPhotos(e.target.files);
              e.target.value = "";
            }}
          />

          {photos.length > 0 && (
            <div className="mb-3 grid grid-cols-3 gap-2">
              {photos.map((photo, i) => (
                <div
                  key={i}
                  className="group relative aspect-square overflow-hidden rounded-lg bg-surface"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- local blob: preview, not an optimizable remote asset */}
                  <img
                    src={photo.previewUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label="Remove photo"
                    className="absolute right-1 top-1 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md"
                  >
                    <CloseIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {photos.length < MAX_PHOTOS && (
            <Button
              type="button"
              variant="secondary"
              className="px-3 py-1.5 text-sm"
              onClick={() => photoInputRef.current?.click()}
            >
              {photos.length > 0 ? "Add more photos" : "Add photos"}
            </Button>
          )}
        </div>

        {!sharing && (
        <div>
          <Button
            type="button"
            variant="secondary"
            className="px-3 py-1.5 text-sm"
            onClick={handleUseLocation}
            disabled={locationStatus === "loading"}
          >
            {coords
              ? "Location added"
              : locationStatus === "loading"
                ? "Getting location…"
                : "Use my current location"}
          </Button>
          <p className="mt-1.5 text-xs text-muted">
            {coords
              ? "People nearby will see a distance on this meetup."
              : locationStatus === "denied"
                ? "Couldn't get your location — the meetup will still post, just without a distance for others."
                : "Optional — lets nearby people see how far away this is."}
          </p>
        </div>
        )}

        {!sharing && crews.length > 0 && (
          <div>
            <Label htmlFor="meetup-crew">Attach to a crew (optional)</Label>
            <select
              id="meetup-crew"
              value={crewId}
              onChange={(e) => setCrewId(e.target.value)}
              className="glass-inset w-full rounded-[14px] px-4 py-3 text-foreground transition-[box-shadow,border-color] focus:border-accent/70 focus:outline-none"
            >
              <option value="">None</option>
              {crews.map((crew) => (
                <option key={crew.id} value={crew.id}>
                  {crew.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {!sharing && (
        <div>
          <Label>Plan</Label>
          <TierPicker
            name="meetup-tier"
            value={tier}
            onChange={(id) => setTier(id as MeetupTier)}
            options={TIER_ORDER.map((t) => ({
              id: t,
              metal: TIER_METALS[t],
              priceCents: MEETUP_TIERS[t].priceCents,
              label: MEETUP_TIERS[t].label,
              priceLabel: t === "free" ? "Free" : undefined,
              subtitle: TIER_SUBTITLES[t],
            }))}
          />
          <p className="mt-1.5 text-xs text-muted">
            Posting is free. Paid tiers sort ahead of free ones, regardless of
            distance.
          </p>
        </div>
        )}

        {needsWebHandoff ? (
          <NativeCheckoutGate nextPath="/discover" what="Paying to promote a meet" />
        ) : (
          <div className="flex gap-3">
            <Button
              type="submit"
              disabled={isPending}
              className="px-4 py-2.5 text-sm"
            >
              {sharing
                ? isPending
                  ? "Sharing…"
                  : "Share meet"
                : isPending
                  ? isPaidMeetupTier(tier)
                    ? "Starting checkout…"
                    : "Posting…"
                  : isPaidMeetupTier(tier)
                    ? `Continue to payment · $${(MEETUP_TIERS[tier].priceCents / 100).toFixed(0)}`
                    : "Post meet"}
            </Button>
            <button
              type="button"
              onClick={resetAndClose}
              className="px-1 py-2.5 text-sm text-muted hover:text-foreground"
            >
              Cancel
            </button>
          </div>
        )}
      </form>
  );
}
