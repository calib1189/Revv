import Image from "next/image";
import Link from "next/link";
import type { InAppBrowser } from "@/lib/in-app-browser";
import type { LeaderboardEntry } from "@/lib/leaderboard/compose-leaderboard";
import { rankForScore, RANK_LABELS, RANK_TEXT_COLORS } from "@/lib/rating/rank";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { ArrowUpIcon } from "@/components/ui/icons";
import { StoreBadges } from "@/features/landing/store-badges";
import { buttonClassName } from "@/components/ui/button";
import { DownloadTracker } from "@/features/landing/download-tracker";

const EMBLEMS = ["bronze", "gold", "emerald", "diamond", "cosmic"] as const;

/**
 * sorza.net/get (and /download): the link for bios, videos and QR codes.
 *
 * A real page on purpose, never a redirect. TikTok's in-app browser
 * refuses to hand a redirect off to the App Store ("Action can't be
 * completed"), which left people on a blank screen. Here they land on
 * SORZA, see the App Store and Google Play badges (their own store
 * first), and get told how to break out to
 * their real browser if the button does nothing. Visitors inside a
 * social app's browser get that instruction as a callout.
 */
export function GetAppPage({
  inApp,
  platform,
  inviteCode = null,
  topEntry = null,
}: {
  inApp: InAppBrowser | null;
  platform: "ios" | "android" | "other";
  /** From ?ref=: someone's username or creator code. An app installed
   * from the store can't see the link, so the page says what to type
   * when the app asks who invited them. */
  inviteCode?: string | null;
  /** The real No. 1 build, shown as the page's photograph with its
   * score: the answer to "what's a rating look like" before they ask.
   * Null when the board can't be read; the tier emblems stand in. */
  topEntry?: LeaderboardEntry | null;
}) {
  const browser = platform === "ios" ? "Safari" : platform === "android" ? "Chrome" : "Safari/Chrome";
  const escape = `If tapping doesn't work, tap the three dots (•••) in the top corner and select 'Open in ${browser}'.`;

  const photo = topEntry?.heroUrl ? topEntry : null;
  const tier = photo ? rankForScore(photo.score) : null;
  const TierIcon = tier ? RANK_MATERIAL_ICONS[tier] : null;

  return (
    <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center pb-14 text-center sm:pt-6">
      <DownloadTracker platform={platform} inApp={inApp} />
      {inApp && (
        <div
          className={`pointer-events-none absolute right-3 top-2 z-10 flex items-center gap-1.5 ${photo ? "text-white" : "text-accent"}`}
          aria-hidden="true"
        >
          <span className="text-[0.75rem] font-semibold">Tap •••</span>
          <ArrowUpIcon className="h-5 w-5 rotate-45" />
        </div>
      )}

      {photo && tier && TierIcon ? (
        <figure className="relative h-[44svh] min-h-[280px] w-full overflow-hidden bg-neutral-950 sm:h-auto sm:aspect-[4/3] sm:rounded-[28px]">
          <Image src={photo.heroUrl!} alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 640px) 448px, 100vw" className="object-cover" />
          <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/50 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
          <figcaption className="absolute inset-x-0 bottom-0 flex items-end gap-4 px-5 pb-5 text-left">
            <div className="min-w-0 flex-1">
              <p className="micro-label text-white/70">No. 1 on SORZA right now</p>
              <p className="mt-1.5 truncate text-[1.25rem] font-bold leading-tight tracking-[-0.02em] text-white">
                {photo.vehicleTitle}
              </p>
              <p className="mt-0.5 truncate text-[0.8125rem] text-white/65">@{photo.ownerUsername}</p>
            </div>
            <div className="flex-shrink-0 text-right">
              <p className="numeral text-[2.5rem] leading-[0.9] text-white">{photo.score.toFixed(2)}</p>
              <p className="mt-1.5 flex items-center justify-end gap-1.5">
                <TierIcon className="h-4 w-4" />
                <span className="micro-label" style={{ color: RANK_TEXT_COLORS[tier] }}>
                  {RANK_LABELS[tier]}
                </span>
              </p>
            </div>
          </figcaption>
        </figure>
      ) : (
        <div className="mt-10 flex items-center justify-center -space-x-3">
          {EMBLEMS.map((tier, i) => (
            <span
              key={tier}
              className="relative h-14 w-14"
              style={{ zIndex: i === 2 ? 3 : i === 1 || i === 3 ? 2 : 1, transform: `scale(${i === 2 ? 1.25 : i === 1 || i === 3 ? 1.08 : 0.92})` }}
            >
              <Image src={`/ranks/${tier}.webp`} alt="" fill sizes="70px" className="object-contain" priority />
            </span>
          ))}
        </div>
      )}

      <div className="flex w-full flex-col items-center px-5">
        <h1 className="mt-8 text-balance text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em]">
          What&apos;s your ride rated?
        </h1>
        <p className="mt-3 max-w-[34ch] text-[0.9375rem] leading-relaxed text-muted">
          Add your build, get a real SORZA score out of 100, and see where you rank on the leaderboard.
        </p>

        <div className="mt-8 flex w-full flex-col gap-4">
          {/* Inside TikTok or Instagram the way out comes first: the badges
              may do nothing until they've switched browsers. */}
          {inApp && (
            <div className="rounded-[18px] bg-accent/10 px-4 py-3.5 text-left">
              <p className="text-[0.8125rem] font-semibold text-accent">You&apos;re in {inApp}&apos;s browser</p>
              <p className="mt-1 text-[0.875rem] leading-relaxed">{escape}</p>
            </div>
          )}

          {/* 48px tall so both badges share one row down to a 360px-wide phone. */}
          <StoreBadges platform={platform} height={48} className="justify-center" />

          {/* A phone's own browser can still be an odd one; on a computer
              there's nothing to tap through, so no hint. */}
          {!inApp && platform !== "other" && (
            <p className="px-2 text-[0.8125rem] leading-relaxed text-muted">{escape}</p>
          )}

          {/* Works right here, even inside TikTok's browser where the
              store badges can stall: one photo, a real score (app/rate). */}
          <Link href="/rate?src=get" className={buttonClassName("secondary", "h-12 w-full text-[0.9375rem]")}>
            Rate your car now, no download
          </Link>
        </div>

        {inviteCode && (
          <p className="mt-6 max-w-[34ch] text-[0.875rem] leading-relaxed text-muted">
            Invited by <span className="font-semibold text-foreground">{inviteCode}</span>. When the app asks
            &quot;Did someone invite you?&quot;, type <span className="font-semibold text-foreground">{inviteCode}</span>.
          </p>
        )}

        <p className="mt-5 text-[0.8125rem] text-muted">
          On a computer?{" "}
          <Link href="/signup" className="font-medium text-foreground underline underline-offset-4">
            Use SORZA on the web
          </Link>
        </p>
      </div>
    </div>
  );
}
