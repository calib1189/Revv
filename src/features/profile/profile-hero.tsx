import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/features/feed/avatar";
import { RankFrame } from "@/features/garage/rank-frame";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { StoryRing } from "@/features/stories/story-ring";
import { VerifiedSeal } from "@/features/profile/verified-credential";
import { rankForScore, RANK_LABELS, tierColorVar } from "@/lib/rating/rank";
import { formatCompactNumber } from "@/lib/format/compact-number";

export interface ProfileHeroProps {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  isFounder: boolean;
  isOwnProfile: boolean;
  /** The best real score across their cars, or null when none is rated. */
  bestScore: number | null;
  storyRing: "unseen" | "seen" | null;
  /** Equipped Name Color cosmetic, if any. */
  nameColor?: { value: string; effectClassName?: string };
  followerCount: number;
  followingCount: number;
  likeCount: number;
  bio: string | null;
  /** Crew tag, links and pinned awards, in that order, under the bio. */
  crew?: ReactNode;
  links?: ReactNode;
  showcase?: ReactNode;
  /** Follow / Message / more, for a visitor. */
  actions?: ReactNode;
}

/** The top of a profile: the rank-framed avatar, one confident name, and a
 * single stat line that leads with the best build's score, the number
 * this app is about. Presentational, so it renders the same in the
 * studio preview as on /u/[username]. */
export function ProfileHero({
  userId,
  username,
  displayName,
  avatarUrl,
  isVerified,
  isFounder,
  isOwnProfile,
  bestScore,
  storyRing,
  nameColor,
  followerCount,
  followingCount,
  likeCount,
  bio,
  crew,
  links,
  showcase,
  actions,
}: ProfileHeroProps) {
  const name = displayName || `@${username}`;
  const nameIsGradient = nameColor?.value.includes("gradient") ?? false;
  const tier = bestScore != null ? rankForScore(bestScore) : null;
  const TierIcon = tier ? RANK_MATERIAL_ICONS[tier] : null;

  const stats: { key: string; value: ReactNode; label: ReactNode; href: string | null }[] = [
    ...(tier && TierIcon && bestScore != null
      ? [
          {
            key: "score",
            value: bestScore.toFixed(2),
            label: (
              <span className="inline-flex items-center gap-1" style={{ color: tierColorVar(tier) }}>
                <TierIcon className="h-3.5 w-3.5" />
                {RANK_LABELS[tier]}
              </span>
            ),
            href: null,
          },
        ]
      : []),
    {
      key: "followers",
      value: formatCompactNumber(followerCount),
      label: "Followers",
      href: `/u/${username}/connections?tab=followers`,
    },
    {
      key: "following",
      value: formatCompactNumber(followingCount),
      label: "Following",
      href: `/u/${username}/connections?tab=following`,
    },
    { key: "likes", value: formatCompactNumber(likeCount), label: "Likes", href: null },
  ];

  return (
    <header className="animate-section-rise flex flex-col items-center text-center">
      {/* The avatar wears its owner's rank ring, the same animated tier
          border the car photos and feed avatars use. Unrated profiles
          get a plain hairline. */}
      <StoryRing
        authorId={userId}
        state={storyRing}
        label={isOwnProfile ? "Your story" : `@${username}'s story`}
        gap="var(--background)"
        width={3}
      >
        {bestScore != null ? (
          <RankFrame score={bestScore} hideBadge className="h-[112px] w-[112px] rounded-full">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-full w-full text-4xl" priority />
          </RankFrame>
        ) : (
          <div className="rounded-full p-[3px] ring-1 ring-border">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-[106px] w-[106px] text-4xl" priority />
          </div>
        )}
      </StoryRing>

      <h1 className="mt-4 flex max-w-full items-center justify-center gap-1.5 text-[1.625rem] font-bold leading-tight tracking-[-0.03em]">
        {nameIsGradient ? (
          <span
            className={`truncate bg-clip-text text-transparent ${nameColor?.effectClassName ?? ""}`}
            style={{ backgroundImage: nameColor!.value }}
          >
            {name}
          </span>
        ) : (
          <span
            className={`truncate ${nameColor?.effectClassName ?? ""}`}
            style={nameColor ? { color: nameColor.value } : undefined}
          >
            {name}
          </span>
        )}
        {isVerified && (
          <VerifiedSeal username={username} isFounder={isFounder} isOwnProfile={isOwnProfile} className="h-[22px] w-[22px]" />
        )}
      </h1>
      {(displayName || isFounder) && (
        <p className="mt-0.5 max-w-full truncate text-[0.9375rem] text-muted">
          {displayName && <>@{username}</>}
          {displayName && isFounder && <span aria-hidden> · </span>}
          {isFounder && <span className="text-foreground/80">Founder &amp; Owner</span>}
        </p>
      )}

      {crew && <div className="mt-3">{crew}</div>}

      {/* One instrument row: score (when rated), then the social counts.
          Hairline dividers, no boxes. */}
      <div className="mt-6 flex w-full max-w-md items-stretch">
        {stats.map((stat, i) => {
          const body = (
            <>
              <p className="numeral text-[1.375rem] leading-none tracking-[-0.03em]">{stat.value}</p>
              <p className="mt-1.5 truncate text-[0.75rem] font-medium text-muted">{stat.label}</p>
            </>
          );
          return (
            <div key={stat.key} className="flex min-w-0 flex-1 items-stretch">
              {i > 0 && <div aria-hidden className="my-1.5 w-px flex-shrink-0 bg-border" />}
              {stat.href ? (
                <Link
                  href={stat.href}
                  className="pressable flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-[12px] py-1 transition-colors active:bg-foreground/[0.06]"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center py-1">{body}</div>
              )}
            </div>
          );
        })}
      </div>

      {bio && <p className="mt-5 max-w-sm whitespace-pre-wrap text-[0.9375rem] leading-relaxed text-foreground/90">{bio}</p>}

      {links}
      {showcase}

      {actions && <div className="mt-6 w-full max-w-md">{actions}</div>}
    </header>
  );
}
