import type { Crew } from "@/lib/db/crews";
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
  /** The tagged vehicle's own active-build score — null with no vehicle or
   * no rating. This, not the author's best, is what sits beside the car. */
  vehicleRatingScore: number | null;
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
