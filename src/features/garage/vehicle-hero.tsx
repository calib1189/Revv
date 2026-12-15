import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRightIcon } from "@/components/ui/icons";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { VehicleHeroPhoto } from "@/features/garage/vehicle-hero-photo";

/** The car page's opening spread: the photo full-bleed and tall enough on
 * a phone that the car is the screen, its name set large on the lower
 * edge over a scrim, and the owner under it. It stops short of the
 * fold so the score's big number (the section right under it) is on the
 * first screen too. */
export function VehicleHero({
  title,
  eyebrow,
  heroUrl,
  galleryUrls,
  isOwner,
  owner,
  nameColor,
  showRateCta,
  topLeft,
  topRight,
}: {
  title: string;
  eyebrow: string;
  heroUrl: string | null;
  galleryUrls: string[];
  isOwner: boolean;
  owner: { username: string; isVerified: boolean } | null;
  /** The owner's equipped nameplate colour (a colour or a gradient). */
  nameColor?: { value: string; effectClassName?: string };
  /** The owner's unrated car: put the way to a score on the photo. */
  showRateCta: boolean;
  topLeft?: ReactNode;
  topRight?: ReactNode;
}) {
  const nameIsGradient = nameColor?.value.includes("gradient") ?? false;
  const nameClass =
    "text-[2.75rem] font-bold leading-[0.98] tracking-[-0.045em] [overflow-wrap:anywhere] sm:text-[4rem]";

  return (
    <div className="relative h-[min(70svh,580px)] w-full overflow-hidden bg-neutral-950 sm:h-[min(72vh,660px)]">
      {heroUrl ? (
        <VehicleHeroPhoto url={heroUrl} title={title} galleryUrls={galleryUrls} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-1 px-8 pb-24 text-center">
          <p className="text-[0.9375rem] font-medium text-white/60">No cover photo yet</p>
          {isOwner && (
            <a href="#manage" className="pressable inline-flex h-11 items-center px-3 text-[0.9375rem] font-semibold text-white">
              Add a cover photo
            </a>
          )}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-black via-black/45 to-transparent" />

      {topLeft && <div className="absolute left-4 top-4 sm:left-6">{topLeft}</div>}
      {topRight && <div className="absolute right-4 top-4 sm:right-6">{topRight}</div>}

      <div className="pointer-events-none absolute inset-x-0 bottom-0">
        <div className="animate-section-rise pointer-events-auto mx-auto w-full max-w-3xl px-5 pb-7 sm:px-6 sm:pb-10">
          {eyebrow && <p className="micro-label text-white/70">{eyebrow}</p>}
          <h1
            className={`mt-2.5 ${nameClass} ${nameIsGradient ? "bg-clip-text text-transparent" : nameColor ? "" : "text-white"} ${nameColor?.effectClassName ?? ""}`}
            style={
              nameColor ? (nameIsGradient ? { backgroundImage: nameColor.value } : { color: nameColor.value }) : undefined
            }
          >
            {title}
          </h1>

          {owner && (
            <Link
              href={`/u/${owner.username}`}
              className="pressable -mb-2 mt-2 inline-flex min-h-[44px] max-w-full items-center gap-1 text-[0.9375rem] font-medium text-white/85"
            >
              <span className="truncate">@{owner.username}</span>
              {owner.isVerified && <VerifiedBadge className="h-4 w-4 flex-shrink-0" />}
            </Link>
          )}

          {showRateCta && (
            <a
              href="#rate"
              className="pressable mt-5 flex h-12 w-full items-center justify-center gap-1.5 rounded-full bg-white text-[1rem] font-semibold text-black sm:max-w-xs"
            >
              Get your SORZA score
              <ChevronRightIcon className="h-4 w-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
