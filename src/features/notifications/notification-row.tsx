import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { Avatar } from "@/features/feed/avatar";
import { FollowButton } from "@/features/profile/follow-button";
import { VideoThumbnail } from "@/features/profile/video-thumbnail";
import { UnreadDot } from "@/features/notifications/mark-all-read-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import {
  CommentIcon,
  HeartIcon,
  PersonIcon,
  UsersIcon,
  CheckIcon,
  CloseIcon,
  GemIcon,
  StarIcon,
  PinIcon,
} from "@/components/ui/icons";
import { relativeTime } from "@/lib/format/relative-time";

/** The small badge on each avatar that says what kind of activity it
 * was, the way iOS marks a notification's source. */
export const KIND_BADGE: Record<string, { icon: ReactNode; color: string }> = {
  like: { icon: <HeartIcon className="h-2.5 w-2.5" />, color: "#ff375f" },
  comment: { icon: <CommentIcon className="h-2.5 w-2.5" />, color: "#0a84ff" },
  comment_reply: { icon: <CommentIcon className="h-2.5 w-2.5" />, color: "#0a84ff" },
  follow: { icon: <PersonIcon className="h-2.5 w-2.5" />, color: "#30d158" },
  peer_rating: { icon: <StarIcon className="h-2.5 w-2.5" />, color: "#ffd60a" },
  crew_join_request: { icon: <UsersIcon className="h-2.5 w-2.5" />, color: "#bf5af2" },
  crew_join_approved: { icon: <UsersIcon className="h-2.5 w-2.5" />, color: "#bf5af2" },
  crew_post: { icon: <UsersIcon className="h-2.5 w-2.5" />, color: "#bf5af2" },
  meetup_attending: { icon: <PinIcon className="h-2.5 w-2.5" />, color: "#ff453a" },
  shop_review: { icon: <StarIcon className="h-2.5 w-2.5" />, color: "#f0cd6e" },
  story_mention: { icon: <PersonIcon className="h-2.5 w-2.5" />, color: "#e1141f" },
  story_answer: { icon: <CommentIcon className="h-2.5 w-2.5" />, color: "#e1141f" },
  comment_reaction: { icon: <HeartIcon className="h-2.5 w-2.5" />, color: "#ff375f" },
  story_reaction: { icon: <HeartIcon className="h-2.5 w-2.5" />, color: "#e1141f" },
  invite_joined: { icon: <UsersIcon className="h-2.5 w-2.5" />, color: "#30d158" },
  meetup_approved: { icon: <CheckIcon className="h-2.5 w-2.5" />, color: "#30d158" },
  meetup_rejected: { icon: <CloseIcon className="h-2.5 w-2.5" />, color: "#8e8e93" },
  ad_approved: { icon: <CheckIcon className="h-2.5 w-2.5" />, color: "#30d158" },
  vehicle_verified: { icon: <GemIcon className="h-2.5 w-2.5" />, color: "#f0cd6e" },
  battle_won: { icon: <StarIcon className="h-2.5 w-2.5" />, color: "#f0cd6e" },
  battle_upset: { icon: <StarIcon className="h-2.5 w-2.5" />, color: "#ff4433" },
};

export interface NotificationRowProps {
  href: string;
  kind: string;
  /** The person behind it, or "SORZA" for the app's own notices. */
  username: string;
  /** null for SORZA's own notices, which wear the app icon. */
  avatarUrl: string | null;
  fromSorza: boolean;
  verified: boolean;
  verb: string;
  createdAt: string;
  unread: boolean;
  thumb: { url: string; kind: "image" | "video" } | null;
  followBack: { id: string; username: string } | null;
  /** The person's profile, opened from their photo or name; null for
   * SORZA's own notices. */
  profileHref: string | null;
}

/** One Activity row: the person's photo with a small badge saying what
 * kind of thing happened, one sentence with the time tucked at its end
 * (Instagram's rhythm), then either Follow back or the post itself. */
export function NotificationRow({
  href,
  kind,
  username,
  avatarUrl,
  fromSorza,
  verified,
  verb,
  createdAt,
  unread,
  thumb,
  followBack,
  profileHref,
}: NotificationRowProps) {
  const badge = KIND_BADGE[kind];
  const avatar = (
    <span className="relative block flex-shrink-0">
      <Avatar
        username={username}
        avatarUrl={fromSorza ? "/icons/icon-192.png" : avatarUrl}
        className="h-12 w-12 text-base"
      />
      {badge && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ring-2 ring-background [&>svg]:h-[9px] [&>svg]:w-[9px]"
          style={{ background: badge.color }}
        >
          {badge.icon}
        </span>
      )}
    </span>
  );
  return (
    // The whole row opens what happened (a stretched link under it); the
    // photo and name sit above that and open the person's profile.
    <li className="relative flex items-center gap-3 pr-4 transition-colors duration-150 active:bg-foreground/[0.06]">
      <Link href={href} aria-label={`${username} ${verb}`} className="absolute inset-0" />
      <div className="pointer-events-none relative flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-3.5 py-2.5 pl-4">
        {profileHref ? (
          <Link href={profileHref} aria-label={`${username}'s profile`} className="pointer-events-auto flex-shrink-0">
            {avatar}
          </Link>
        ) : (
          avatar
        )}
        <span className="min-w-0 flex-1 text-[0.9375rem] leading-[1.35]">
          {profileHref ? (
            <Link href={profileHref} className="pointer-events-auto font-semibold">
              {username}
            </Link>
          ) : (
            <span className="font-semibold">{username}</span>
          )}
          {verified && <VerifiedBadge className="ml-1 h-3.5 w-3.5 align-[-0.15em]" />}{" "}
          <span className="text-foreground/85">{verb}</span>{" "}
          <span className="whitespace-nowrap text-muted" suppressHydrationWarning>
            {relativeTime(createdAt)}
          </span>
        </span>
        <UnreadDot unread={unread} />
      </div>
      {followBack ? (
        <FollowButton
          followeeId={followBack.id}
          followeeUsername={followBack.username}
          initialIsFollowing={false}
          followLabel="Follow back"
          className="relative h-9 flex-shrink-0 px-4 py-0 text-[0.8125rem] font-semibold"
        />
      ) : thumb ? (
        <Link
          href={href}
          aria-hidden
          tabIndex={-1}
          className="relative h-12 w-12 flex-shrink-0 overflow-hidden rounded-[8px] bg-surface"
        >
          {thumb.kind === "video" ? (
            <VideoThumbnail url={thumb.url} className="h-full w-full object-cover" />
          ) : (
            <Image src={thumb.url} alt="" fill sizes="48px" className="object-cover" />
          )}
        </Link>
      ) : null}
    </li>
  );
}

/** A day group's heading: Today, This Week, Earlier. */
export function NotificationSectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="px-4 pb-1 pt-3 text-[1.0625rem] font-bold tracking-[-0.01em]">{children}</h2>;
}
