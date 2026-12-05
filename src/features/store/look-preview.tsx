import Image from "next/image";
import type { StoreItem } from "@/lib/store/catalog";
import { CrewIcon, WheelIcon } from "@/components/ui/icons";
import { AchievementMedal } from "@/features/achievements/achievement-medal";
import { ACHIEVEMENTS, getAchievement } from "@/lib/achievements/catalog";

export type LookScope = "profile" | "garage" | "crew";

export interface Look {
  /** A name color (profile name, nameplate or crew name). */
  text: StoreItem | null;
  /** A profile background or crew banner. */
  background: StoreItem | null;
  /** A showcase frame or crew badge frame. */
  ring: StoreItem | null;
}

/** The viewer's own pictures, so a preview is their profile, their car
 * and their crew rather than a stand-in. Any of them may be missing. */
export interface PreviewMedia {
  avatarUrl: string | null;
  carPhotoUrl: string | null;
  /** The first achievement they pinned, for the showcase frame. */
  showcaseAchievementId: string | null;
  crewLogoUrl: string | null;
  crewPhotoUrl: string | null;
}

export const NO_PREVIEW_MEDIA: PreviewMedia = {
  avatarUrl: null,
  carPhotoUrl: null,
  showcaseAchievementId: null,
  crewLogoUrl: null,
  crewPhotoUrl: null,
};

/** Text in a store name color: a flat color, or a gradient clipped to
 * the letters (with its shimmer class, for the epic ones). */
export function StyledName({ item, children, className = "" }: { item: StoreItem | null; children: React.ReactNode; className?: string }) {
  if (!item) return <span className={`text-white ${className}`}>{children}</span>;
  const gradient = item.value.includes("gradient");
  return (
    <span
      className={`${gradient ? "bg-clip-text text-transparent" : ""} ${item.effectClassName ?? ""} ${className}`}
      style={gradient ? { backgroundImage: item.value } : { color: item.value }}
    >
      {children}
    </span>
  );
}

/**
 * A cosmetic where it's actually worn, drawn the way the real page draws
 * it: on a profile, the background as the ambient wash behind the avatar
 * and name, the name color on the name, the showcase frame round a pinned
 * achievement; in the garage, the nameplate over the car's photo; for a
 * crew, its card with the banner edging it and the frame round the logo.
 * Fills its parent (which sets the size), so the shop grid and the
 * try-on sheet share it. `size` only scales the type.
 */
export function LookPreview({
  scope,
  label,
  look,
  media,
  size = "sm",
}: {
  scope: LookScope;
  label: string;
  look: Look;
  media: PreviewMedia;
  size?: "sm" | "lg";
}) {
  const lg = size === "lg";
  if (scope === "garage") return <GaragePreview label={label} look={look} photoUrl={media.carPhotoUrl} lg={lg} />;
  if (scope === "crew") return <CrewPreview label={label} look={look} media={media} lg={lg} />;
  return <ProfilePreview label={label} look={look} media={media} lg={lg} />;
}

function ProfilePreview({ label, look, media, lg }: { label: string; look: Look; media: PreviewMedia; lg: boolean }) {
  const initial = label.replace(/^@/, "").charAt(0).toUpperCase() || "S";
  // The frame needs something to sit round: their pinned achievement,
  // else the first one everyone earns.
  const achievement = look.ring ? (getAchievement(media.showcaseAchievementId ?? "") ?? ACHIEVEMENTS[0]) : null;
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0c0c0f]">
      {look.background && (
        <div
          aria-hidden
          className={`ambient-fade absolute inset-x-0 top-0 h-[80%] opacity-60 ${look.background.effectClassName ?? ""}`}
          style={{ backgroundImage: look.background.value }}
        />
      )}
      <div className={`relative flex h-full flex-col items-center justify-center px-3 text-center ${lg ? "gap-3" : "gap-2"}`}>
        <span
          className={`relative block flex-shrink-0 overflow-hidden rounded-full bg-neutral-800 ring-1 ring-white/10 ${lg ? "h-20 w-20" : "h-14 w-14"}`}
        >
          {media.avatarUrl ? (
            <Image src={media.avatarUrl} alt="" fill sizes={lg ? "80px" : "56px"} className="object-cover" />
          ) : (
            <span className={`flex h-full w-full items-center justify-center font-bold text-white/80 ${lg ? "text-[1.75rem]" : "text-[1.25rem]"}`}>
              {initial}
            </span>
          )}
        </span>
        <StyledName item={look.text} className={`block max-w-full truncate font-bold tracking-[-0.02em] ${lg ? "text-[1.5rem]" : "text-[1rem]"}`}>
          {label}
        </StyledName>
        {achievement && look.ring && (
          <span className={`flex max-w-full items-center gap-1.5 rounded-full bg-white/[0.08] py-1 pl-1 pr-2.5 ${look.ring.value}`}>
            <AchievementMedal achievement={achievement} className={`flex-shrink-0 ${lg ? "h-8 w-8" : "h-6 w-6"}`} compact />
            <span className={`truncate font-medium text-white ${lg ? "text-xs" : "text-[0.6875rem]"}`}>{achievement.name}</span>
          </span>
        )}
      </div>
    </div>
  );
}

function GaragePreview({ label, look, photoUrl, lg }: { label: string; look: Look; photoUrl: string | null; lg: boolean }) {
  const backdrop = look.background;
  return (
    <div className="absolute inset-0 overflow-hidden bg-neutral-950">
      {/* With a backdrop, the car sits on it as a framed photo, as on
          the garage's car card. */}
      {backdrop && (
        <div className={`absolute inset-0 ${backdrop.effectClassName ?? ""}`} style={{ backgroundImage: backdrop.value }} />
      )}
      <div
        className={
          backdrop
            ? `absolute overflow-hidden shadow-[0_12px_32px_-12px_rgb(0_0_0/0.7)] ${lg ? "inset-x-4 bottom-10 top-4 rounded-[18px]" : "inset-x-2.5 bottom-6 top-2.5 rounded-[12px]"}`
            : "absolute inset-0"
        }
      >
        {photoUrl ? (
          <Image src={photoUrl} alt="" fill sizes={lg ? "512px" : "240px"} className="object-cover" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-neutral-900 bg-[radial-gradient(90%_80%_at_50%_100%,rgba(255,255,255,0.07),transparent_65%)]">
            <WheelIcon className="h-16 w-16 text-white/[0.08]" />
          </div>
        )}
        {/* Same top scrim and nameplate as the garage's car card. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-black/65 via-black/20 to-transparent" />
        <div className={`absolute inset-x-0 top-0 ${lg ? "p-5" : "p-3"}`}>
          <StyledName item={look.text} className={`block truncate font-bold tracking-[-0.02em] ${lg ? "text-[1.625rem]" : "text-[1.0625rem]"}`}>
            {label}
          </StyledName>
        </div>
      </div>
    </div>
  );
}

function CrewPreview({ label, look, media, lg }: { label: string; look: Look; media: PreviewMedia; lg: boolean }) {
  const logoSize = lg ? 48 : 36;
  const radius = lg ? 14 : 11;
  // The crew card: a bought banner edges it (round the crew's photo) or
  // fills it when there's no photo, as in Discover and on the crew page.
  return (
    <div className={`absolute inset-0 bg-[#0c0c0f] ${lg ? "p-0" : "p-2.5"}`}>
      <div
        className={`relative h-full w-full overflow-hidden bg-neutral-900 ${lg ? "rounded-[22px]" : "rounded-[14px]"} ${
          look.background ? `p-[3px] ${look.background.effectClassName ?? ""}` : ""
        }`}
        style={look.background ? { backgroundImage: look.background.value } : undefined}
      >
        <div className={`relative h-full w-full overflow-hidden ${look.background ? (lg ? "rounded-[19px]" : "rounded-[11px]") : ""}`}>
          {media.crewPhotoUrl ? (
            <Image src={media.crewPhotoUrl} alt="" fill sizes={lg ? "512px" : "240px"} className="object-cover" />
          ) : look.background ? null : (
            <div className="flex h-full w-full items-center justify-center">
              <CrewIcon className="h-9 w-9 text-white/20" />
            </div>
          )}
          <div className="photo-scrim pointer-events-none absolute inset-0" />
          <div className={`absolute inset-x-0 bottom-0 flex items-end gap-2.5 ${lg ? "p-4" : "p-2.5"}`}>
            <span
              className={`relative block flex-shrink-0 ${look.ring ? `${look.ring.value} frame-flush` : ""}`}
              style={{ width: logoSize, height: logoSize, borderRadius: radius, ["--frame-r" as string]: `${radius}px` }}
            >
              <span
                className={`relative flex h-full w-full items-center justify-center overflow-hidden bg-neutral-800 font-bold text-white ${
                  look.ring ? "" : "ring-2 ring-white/15"
                } ${lg ? "text-lg" : "text-[0.9375rem]"}`}
                style={{ borderRadius: radius }}
              >
                {media.crewLogoUrl ? (
                  <Image src={media.crewLogoUrl} alt="" fill sizes={`${logoSize}px`} className="object-cover" />
                ) : (
                  label.charAt(0).toUpperCase()
                )}
              </span>
            </span>
            <StyledName item={look.text} className={`min-w-0 truncate font-bold tracking-[-0.01em] ${lg ? "text-[1.125rem]" : "text-[0.875rem]"}`}>
              {label}
            </StyledName>
          </div>
        </div>
      </div>
    </div>
  );
}
