import Link from "next/link";
import type { Crew } from "@/lib/db/crews";
import { Avatar } from "@/features/feed/avatar";
import { PhotoCarousel } from "@/features/feed/photo-carousel";
import { VideoPlayer } from "@/features/feed/video-player";
import { LikeButton } from "@/features/feed/like-button";
import { SaveButton } from "@/features/feed/save-button";
import { CaptionText } from "@/features/feed/caption-text";
import { CommentIcon, EyeIcon } from "@/components/ui/icons";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { relativeTime } from "@/lib/format/relative-time";
import { formatCompactNumber } from "@/lib/format/compact-number";
import type { Post } from "@/lib/db/posts";

export interface PostMediaItem {
  url: string;
  kind: "image" | "video";
  width: number | null;
  height: number | null;
}

export interface PostCardData {
  post: Post;
  authorId: string;
  /** Whether the author has a story up, and if so whether the viewer has
   * watched all of it. */
  authorStory?: "unseen" | "seen" | null;
  authorUsername: string;
  authorAvatarUrl: string | null;
  authorIsVerified: boolean;
  vehicleTitle: string | null;
  /** The crew the post is shared to, in its bought look. */
  crew?: { crew: Pick<Crew, "id" | "name" | "equipped_crew_name_color" | "equipped_crew_banner" | "equipped_crew_frame">; logoUrl: string | null } | null;
  soundId: string | null;
  soundTitle: string | null;
  /** Shown beside the title on the post — a Creative Commons track has to
   * credit its artist wherever it plays. */
  soundArtist: string | null;
  /** Only meaningful for a photo post — a video's own native audio plays
   * as normal instead; see swipe-slide.tsx's PhotoMedia/VideoMedia split. */
  soundUrl: string | null;
  /** Where in that sound to start — the part the poster picked in the
   * composer's trim sheet. 0 when there's no attached sound. */
  soundStartMs: number;
  /** The author's single best build score across all their vehicles —
   * same source as the rank ring on their profile page, not just
   * whichever vehicle (if any) is tagged on this specific post. */
  authorBestRatingScore: number | null;
  media: PostMediaItem[];
  likeCount: number;
  commentCount: number;
  saveCount: number;
  viewCount: number;
  isLiked: boolean;
  isSaved: boolean;
  /** Whether the current viewer already follows this post's author — null
   * when there's no signed-in viewer to have a follow relationship at
   * all, distinct from `false` (signed in, just not following yet). */
  isFollowingAuthor: boolean | null;
  isOwnPost: boolean;
  isAuthenticated: boolean;
  /** Opaque pagination cursor for the ranked "For You" feed — present
   * only when this card came from listRankedFeedPosts, absent for
   * plain chronological listings (a profile's reel view, /saved) that
   * have no ranking to paginate through. */
  rankCursor?: string;
}

export function PostCard({ data }: { data: PostCardData }) {
  const {
    post,
    authorUsername,
    authorAvatarUrl,
    vehicleTitle,
    media,
    likeCount,
    commentCount,
    viewCount,
    isLiked,
    isSaved,
    isAuthenticated,
  } = data;

  const video = post.post_type === "video" ? media[0] : null;

  return (
    <article className="glass overflow-hidden rounded-2xl">
      <div className="flex items-center gap-3 px-4 py-3">
        <Avatar username={authorUsername} avatarUrl={authorAvatarUrl} />
        <div className="min-w-0 flex-1">
          <Link
            href={`/u/${authorUsername}?from=${post.id}`}
            className="flex items-center gap-1 text-sm font-medium hover:underline"
          >
            <span className="truncate">@{authorUsername}</span>
            {data.authorIsVerified && <VerifiedBadge className="h-3.5 w-3.5" />}
          </Link>
          {vehicleTitle && post.vehicle_id && (
            <Link
              href={`/garage/${post.vehicle_id}?from=${post.id}`}
              className="truncate text-xs text-muted hover:text-foreground"
            >
              {vehicleTitle}
            </Link>
          )}
        </div>
        <span className="flex-shrink-0 text-xs text-muted" suppressHydrationWarning>
          {relativeTime(post.created_at)}
        </span>
      </div>

      {video ? (
        <VideoPlayer url={video.url} width={video.width} height={video.height} />
      ) : (
        <Link href={`/p/${post.id}`}>
          <PhotoCarousel photos={media.map((m) => ({ url: m.url, width: m.width, height: m.height }))} />
        </Link>
      )}

      <div className="flex items-center gap-4 px-4 pt-3">
        <LikeButton
          postId={post.id}
          initialLiked={isLiked}
          initialCount={likeCount}
          isAuthenticated={isAuthenticated}
        />
        <Link
          href={`/p/${post.id}`}
          className="flex items-center gap-1.5 text-sm text-muted hover:text-foreground"
        >
          <CommentIcon className="h-5 w-5" />
          {commentCount > 0 && <span className="numeral">{commentCount}</span>}
        </Link>
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <EyeIcon className="h-5 w-5" />
          <span className="numeral">{formatCompactNumber(viewCount)}</span>
        </span>
        <div className="flex-1" />
        <SaveButton
          postId={post.id}
          initialSaved={isSaved}
          isAuthenticated={isAuthenticated}
        />
      </div>

      {post.caption && (
        <div className="px-4 pb-4 pt-2 text-sm leading-relaxed">
          <span className="font-medium">@{authorUsername}</span>{" "}
          <CaptionText text={post.caption} className="inline" />
        </div>
      )}
      {!post.caption && <div className="pb-4" />}
    </article>
  );
}
