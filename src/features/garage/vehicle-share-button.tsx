"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ShareIcon, TikTokIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { SITE_URL } from "@/lib/site-url";
import { TIKTOK_SHARE_POINTS } from "@/lib/points/values";
import { claimTikTokSharePointsAction } from "@/features/garage/tiktok-share-actions";
import { hasNativeTikTokShare, saveCardAndOpenTikTok, type TikTokOpenResult } from "@/lib/native/tiktok-share";

type ShareStatus = "idle" | "copied" | "failed";

/** Shares a build's public page. That page has real OG metadata
 * (generateMetadata + opengraph-image.tsx), so the link posts as a card
 * with the car's photo and score, not a bare URL. `text` goes out with
 * the link (see lib/rating/share-text.ts): a score and a dare get far
 * more taps than a URL on its own. */
function useShareBuild(vehicleId: string, text: string, cardUrl?: string, refUsername?: string) {
  const [status, setStatus] = useState<ShareStatus>("idle");
  const card = useCardFile(cardUrl);

  async function share() {
    // The owner's own share carries ?ref= (features/invites/capture-invite-ref),
    // so it works as their invite link too.
    const url = `${SITE_URL}/garage/${vehicleId}${refUsername ? `?ref=${encodeURIComponent(refUsername)}` : ""}`;
    // The build's trading card (garage/[vehicleId]/card) goes with the
    // link when this device can share images. Loaded ahead of time: iOS
    // only opens the share sheet right after the tap, and drawing the card
    // can take a few seconds. Not ready, or no image sharing: the link.
    if (card && navigator.canShare?.({ files: [card] })) {
      try {
        // Some apps drop `url` when a file is attached, so it rides in the text.
        await navigator.share({ files: [card], text: `${text} ${url}` });
      } catch {
        // User dismissed the native share sheet — not an error.
      }
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({ text, url });
      } catch {
        // User dismissed the native share sheet — not an error.
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setStatus("copied");
    } catch {
      // Clipboard access can be denied (browser settings, an insecure
      // context) even when navigator.clipboard exists — silently doing
      // nothing here would leave someone tapping Share with zero
      // feedback and no way to know it didn't work.
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 1500);
  }

  return { status, share };
}

/** The card image as a File, fetched once in the background. Null until
 * it's ready, or if it can't be drawn (the share falls back to the link). */
function useCardFile(cardUrl: string | undefined): File | null {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (!cardUrl) return;
    let cancelled = false;
    fetch(cardUrl)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (!cancelled) setFile(new File([blob], "sorza-card.png", { type: "image/png" }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cardUrl]);
  return file;
}

function statusLabel(status: ShareStatus): string {
  return status === "copied" ? "Link copied" : "Couldn't copy link";
}

/** The round Share button on the build page's photo. */
export function VehicleShareButton({ vehicleId, text, refUsername }: { vehicleId: string; text: string; refUsername?: string }) {
  const { status, share } = useShareBuild(vehicleId, text, undefined, refUsername);

  return (
    <button
      type="button"
      onClick={share}
      aria-label="Share this build"
      className="pressable relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xl"
    >
      <ShareIcon className="h-4.5 w-4.5" />
      {status !== "idle" && (
        <span
          className={`absolute right-0 top-11 whitespace-nowrap rounded-lg bg-black/80 px-2.5 py-1 text-xs font-medium ${
            status === "failed" ? "text-danger" : "text-white"
          }`}
        >
          {statusLabel(status)}
        </span>
      )}
    </button>
  );
}

/** "Share my score", under the owner's own rating: the moment someone
 * has just seen their score is when they're most likely to post it. */
export function ShareScoreButton({
  vehicleId,
  text,
  cardUrl,
  refUsername,
}: {
  vehicleId: string;
  text: string;
  cardUrl?: string;
  refUsername?: string;
}) {
  const { status, share } = useShareBuild(vehicleId, text, cardUrl, refUsername);

  return (
    <div className="flex flex-col items-center gap-1.5">
      <Button
        type="button"
        variant="secondary"
        onClick={share}
        className="h-11 w-full gap-2 text-[0.9375rem] font-semibold"
      >
        <ShareIcon className="h-4 w-4" />
        Share my score
      </Button>
      {status !== "idle" && (
        <p role="status" className={`text-xs ${status === "failed" ? "text-danger" : "text-muted"}`}>
          {statusLabel(status)}
        </p>
      )}
    </div>
  );
}

const subscribeNever = () => () => {};
let sharesImages: boolean | null = null;
/** Whether this device's share sheet takes an image. Asked once. */
function deviceSharesImages(): boolean {
  if (sharesImages === null) {
    const probe = new File([new Blob()], "probe.png", { type: "image/png" });
    sharesImages = Boolean(navigator.canShare?.({ files: [probe] }));
  }
  return sharesImages;
}

/** "Post to TikTok", under the owner's own score. In the iPhone app the
 * score card is saved to Photos and TikTok opens (TikTok isn't in the
 * iOS share sheet); elsewhere the card goes into the share sheet, where
 * Android lists TikTok. The caption is copied first either way, since
 * TikTok takes no text from either route. Pays a one-time bonus per car
 * (0141) once TikTok has been reached. Hidden where neither route
 * exists (a desktop browser). */
export function TikTokShareButton({
  vehicleId,
  text,
  cardUrl: tradingCardUrl,
  bonusClaimed,
}: {
  vehicleId: string;
  text: string;
  cardUrl: string;
  bonusClaimed: boolean;
}) {
  // TikTok gets the full-screen 9:16 version of the card.
  const cardUrl = `${tradingCardUrl}${tradingCardUrl.includes("?") ? "&" : "?"}format=tiktok`;
  const card = useCardFile(cardUrl);
  const canShareFiles = useSyncExternalStore(subscribeNever, deviceSharesImages, () => false);
  const [native, setNative] = useState(false);
  const [claimed, setClaimed] = useState(bonusClaimed);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; tone: "muted" | "accent" | "danger" } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hasNativeTikTokShare().then((yes) => {
      if (!cancelled) setNative(yes);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!canShareFiles && !native) return null;
  const ready = native || Boolean(card);

  const caption = `${text} Get yours rated free: sorza.net/download #sorza #cartok #carsoftiktok`;

  async function post() {
    if (!ready || busy) return;
    setBusy(true);
    setNote(null);
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      // No clipboard: the card still shares, just without the caption ready.
    }
    // The card went straight into TikTok's editor (Share Kit), not just to Photos.
    let direct = false;
    if (native) {
      const result = await saveCardAndOpenTikTok(new URL(cardUrl, window.location.origin).href).catch(
        (): TikTokOpenResult => ({ saved: false, opened: false, reason: "save" }),
      );
      direct = result.direct === true;
      if (!result.opened) {
        setNote({
          text:
            result.reason === "photos"
              ? "Allow SORZA to add photos in Settings, then try again."
              : result.saved
                ? "Card saved to Photos. Install TikTok to post it."
                : "Couldn't save your card. Try again.",
          tone: "danger",
        });
        setBusy(false);
        return;
      }
    } else {
      try {
        await navigator.share({ files: [card!], text: caption });
      } catch {
        // Dismissed the share sheet: nothing was shared, nothing is paid.
        setBusy(false);
        return;
      }
    }
    if (claimed) {
      setNote({
        text: direct
          ? "Card sent to TikTok, caption copied."
          : native
            ? "Card saved to Photos, caption copied."
            : "Caption copied. Paste it into your TikTok post.",
        tone: "muted",
      });
      setBusy(false);
      return;
    }
    const result = await claimTikTokSharePointsAction(vehicleId).catch(() => ({
      awarded: 0,
      error: "Couldn't add your points. Try again.",
    }));
    if (result.error) {
      setNote({ text: result.error, tone: "danger" });
    } else {
      setClaimed(true);
      setNote({
        text:
          result.awarded > 0
            ? `+${result.awarded} points. ${direct ? "Your card is in TikTok, caption copied." : native ? "Your card is the newest photo in TikTok, caption copied." : "Caption copied, paste it into your post."}`
            : "Caption copied. Paste it into your TikTok post.",
        tone: result.awarded > 0 ? "accent" : "muted",
      });
    }
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <Button
        type="button"
        onClick={post}
        disabled={!ready || busy}
        className="h-11 w-full gap-2 text-[0.9375rem] font-semibold"
      >
        <TikTokIcon className="h-[18px] w-[18px]" />
        {ready ? "Post to TikTok" : "Getting your card ready…"}
        {!claimed && ready && (
          <span className="numeral rounded-full bg-white/20 px-2 py-0.5 text-[0.75rem] font-semibold">+{TIKTOK_SHARE_POINTS}</span>
        )}
      </Button>
      {note ? (
        <p
          role="status"
          className={`text-center text-xs ${note.tone === "danger" ? "text-danger" : note.tone === "accent" ? "font-semibold text-accent" : "text-muted"}`}
        >
          {note.text}
        </p>
      ) : (
        !claimed && (
          <p className="text-center text-xs text-muted">
            {native ? "Opens TikTok with your card ready. One bonus per car." : "Pick TikTok in the share menu. One bonus per car."}
          </p>
        )
      )}
    </div>
  );
}
