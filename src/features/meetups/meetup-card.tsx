import Link from "next/link";
import Image from "next/image";
import { PinIcon, GemIcon, UsersIcon, GalleryIcon } from "@/components/ui/icons";
import { formatDistance } from "@/lib/geo/distance";
import { MEETUP_TIERS, type Meetup, type MeetupTier } from "@/lib/db/meetups";
import { RANK_TEXT_COLORS } from "@/lib/rating/rank";
import { repeatLabel } from "@/lib/meetups/recurrence";
import { meetStockPhoto } from "@/lib/stock-photos";

// Same silver/gold/diamond palette as components/ui/tier-picker.tsx —
// reused for color only, no functional link to the rank system.
const TIER_METAL_COLORS: Record<MeetupTier, string> = {
  free: RANK_TEXT_COLORS.iron,
  standard: RANK_TEXT_COLORS.silver,
  promoted: RANK_TEXT_COLORS.gold,
  diamond: RANK_TEXT_COLORS.diamond,
};

export interface MeetupCardData {
  meetup: Meetup;
  hostUsername: string;
  photoUrl: string | null;
  photoCount: number;
  goingCount: number;
  distanceMiles: number | null;
  /** True for the first card in the list — it's the one that ends up
   * as the page's Largest Contentful Paint, so it should load eagerly
   * instead of lazily like every card below the fold. */
  priority?: boolean;
}

export function MeetupCard({
  meetup,
  hostUsername,
  photoUrl,
  photoCount,
  goingCount,
  distanceMiles,
  priority,
}: MeetupCardData) {
  const start = new Date(meetup.starts_at);
  const weekdayTime = `${start.toLocaleDateString("en-US", { weekday: "short" })} ${start.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

  // The photo does the work; the details sit under it on the page, no
  // card around them, led by the date the way an invite reads.
  return (
    <Link href={`/discover/${meetup.id}`} className="pressable group block">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[22px] bg-fill">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 640px) 600px, 100vw"
            className="object-cover"
          />
        ) : (
          // No photo yet: a labeled stock shot instead of a blank gap.
          <>
            <Image
              src={meetStockPhoto(meetup.id)}
              alt=""
              fill
              priority={priority}
              sizes="(min-width: 640px) 600px, 100vw"
              className="object-cover opacity-80"
            />
            <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[0.625rem] font-medium text-white/85 backdrop-blur-sm">
              Stock photo
            </span>
          </>
        )}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/[0.06]" />

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          {/* Gold and Diamond only: "Free" on most cards would be noise. */}
          {(meetup.tier === "promoted" || meetup.tier === "diamond") && (
            <span
              className="flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-wide backdrop-blur-md"
              style={{ color: TIER_METAL_COLORS[meetup.tier] }}
            >
              <GemIcon className="h-3 w-3" />
              {MEETUP_TIERS[meetup.tier].label}
            </span>
          )}
        </div>
        {photoCount > 1 && (
          <span className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-[0.6875rem] font-semibold text-white backdrop-blur-md">
            <GalleryIcon className="h-3 w-3" />
            {photoCount}
          </span>
        )}
      </div>

      <div className="flex gap-3.5 px-0.5 pt-3">
        {/* The date, as a calendar reads it. */}
        <div className="flex w-11 flex-shrink-0 flex-col items-center border-r border-border pr-3.5" suppressHydrationWarning>
          <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-accent" suppressHydrationWarning>
            {start.toLocaleString("en-US", { month: "short" })}
          </span>
          <span className="numeral text-[1.625rem] font-bold leading-none tracking-[-0.03em]" suppressHydrationWarning>
            {start.getDate()}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-[1.125rem] font-bold leading-snug tracking-[-0.015em]">{meetup.title}</p>
          <p className="mt-1 truncate text-[0.8125rem] text-muted" suppressHydrationWarning>
            <span className="font-semibold text-foreground" suppressHydrationWarning>{weekdayTime}</span>
            {meetup.repeat && <> · {repeatLabel(meetup.starts_at, meetup.repeat, meetup.timezone)}</>}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[0.8125rem] text-muted">
            <PinIcon className="h-3.5 w-3.5 flex-shrink-0" />
            <span className="min-w-0 flex-1 truncate">{meetup.location_name}</span>
            {distanceMiles != null && (
              <span className="numeral flex-shrink-0 font-semibold text-foreground">{formatDistance(distanceMiles)}</span>
            )}
          </p>

          {meetup.description && (
            <p className="mt-2 line-clamp-2 text-[0.875rem] leading-relaxed text-foreground/85">{meetup.description}</p>
          )}

          <div className="mt-2 flex items-center justify-between gap-3 text-[0.75rem] text-muted">
            <p className="min-w-0 truncate">
              {meetup.external_source === "ticketmaster" ? (
                <>Listed on <span className="font-semibold text-foreground">Ticketmaster</span></>
              ) : (
                <>
                  {meetup.shared_by_member ? "Shared by" : "Hosted by"}{" "}
                  <span className="font-semibold text-foreground">@{hostUsername}</span>
                </>
              )}
            </p>
            {goingCount > 0 && (
              <p className="flex flex-shrink-0 items-center gap-1">
                <UsersIcon className="h-3.5 w-3.5" />
                <span className="numeral font-semibold text-foreground">{goingCount.toLocaleString("en-US")}</span> going
              </p>
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
