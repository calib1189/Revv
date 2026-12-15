import { getCommentPhotos, type CommentPhoto } from "@/lib/db/comment-photos";
import Link from "next/link";
import type { Metadata } from "next";
import { DEFAULT_OG_IMAGE, postDescription } from "@/lib/seo/site";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getPostById } from "@/lib/db/posts";
import { getProfileByUserId, getProfilesByIds } from "@/lib/db/profiles";
import { getVehicleById } from "@/lib/db/vehicles";
import { listPostMediaForPosts } from "@/lib/db/post-media";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { getLikeCount, getLikedPostIds } from "@/lib/db/likes";
import { getSavedPostIds } from "@/lib/db/saves";
import { getViewCount, recordPostView } from "@/lib/db/post-views";
import { listCommentsByPost } from "@/lib/db/comments";
import { getBestRatingScoresByOwnerIds } from "@/lib/rating/best-build-scores";
import { getSoundById, publicSoundUrl } from "@/lib/db/sounds";
import { clampSoundStartMs } from "@/lib/validation/sound";
import { Avatar } from "@/features/feed/avatar";
import { CaptionText } from "@/features/feed/caption-text";
import { CommentIcon, EyeIcon, MusicIcon } from "@/components/ui/icons";
import { RankFrame } from "@/features/garage/rank-frame";
import { rankForScore, tierColorVar } from "@/lib/rating/rank";
import { formatScore } from "@/lib/rating/share-text";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { VideoPlayer } from "@/features/feed/video-player";
import { PostPhotoView } from "@/features/feed/post-photo-view";
import { PostSoundPlayer } from "@/features/feed/post-sound-player";
import { listHotspotsForMedia } from "@/lib/db/hotspots";
import { getActiveBuild } from "@/lib/db/builds";
import { listBuildParts } from "@/lib/db/build-parts";
import { getPartsByIds } from "@/lib/db/parts";
import { LikeButton } from "@/features/feed/like-button";
import { SaveButton } from "@/features/feed/save-button";
import { CommentList } from "@/features/feed/comment-list";
import { getReactionSummaries } from "@/lib/db/reactions";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/reactions";
import { CommentForm } from "@/features/feed/comment-form";
import { PostOptionsButton } from "@/features/feed/post-options-button";
import { relativeTime } from "@/lib/format/relative-time";


/** A post's search result and link preview: its caption and its first
 * photo, so a shared post shows the car, not a bare link. */
export async function generateMetadata({ params }: { params: Promise<{ postId: string }> }): Promise<Metadata> {
  const { postId } = await params;
  const supabase = await createClient();
  const post = await getPostById(supabase, postId).catch(() => null);
  if (!post) return {};
  const [author, vehicle, media] = await Promise.all([
    getProfileByUserId(supabase, post.author_id).catch(() => null),
    post.vehicle_id ? getVehicleById(supabase, post.vehicle_id).catch(() => null) : null,
    listPostMediaForPosts(supabase, [post.id]).catch(() => []),
  ]);
  const carName = vehicle ? [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(" ") : null;
  const description = postDescription({ caption: post.caption, username: author?.username ?? null, carName });
  const title = carName ? `${carName} by @${author?.username ?? "a SORZA member"}` : `Post by @${author?.username ?? "a SORZA member"}`;
  const photo = media.find((m) => m.media?.kind === "image")?.media;
  const images = photo ? [{ url: publicMediaUrl(supabase, photo.storage_path), width: photo.width ?? undefined, height: photo.height ?? undefined }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/p/${post.id}` },
    openGraph: { title, description, type: "article", url: `/p/${post.id}`, images: images ?? [DEFAULT_OG_IMAGE] },
    twitter: { title, description, ...(images ? { images: images.map((i) => i.url) } : {}) },
  };
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  const supabase = await createClient();

  const [post, user] = await Promise.all([
    getPostById(supabase, postId),
    getCurrentUser(),
  ]);
  if (!post) notFound();

  // Everything that only needs the post loads at once. The view is
  // recorded before it's counted, so your own visit shows in the number.
  const [author, vehicle, postMedia, likeCount, comments, sound, viewCount, likedIds, savedIds] = await Promise.all([
    getProfileByUserId(supabase, post.author_id),
    post.vehicle_id ? getVehicleById(supabase, post.vehicle_id) : null,
    listPostMediaForPosts(supabase, [post.id]),
    getLikeCount(supabase, post.id),
    listCommentsByPost(supabase, post.id),
    post.sound_id ? getSoundById(supabase, post.sound_id) : null,
    (user ? recordPostView(supabase, post.id, user.id).catch(() => {}) : Promise.resolve()).then(() =>
      getViewCount(supabase, post.id),
    ),
    user ? getLikedPostIds(supabase, user.id, [post.id]) : Promise.resolve(new Set<string>()),
    user ? getSavedPostIds(supabase, user.id, [post.id]) : Promise.resolve(new Set<string>()),
  ]);
  // Only a photo post actually needs the audio played here — a video's
  // own native track plays unchanged (same split as swipe-slide.tsx).
  // The attribution chip below still shows for either post type.
  const soundUrl = sound && post.post_type === "photo" ? publicSoundUrl(supabase, sound.storage_path) : null;
  const soundStartMs = sound ? clampSoundStartMs(post.sound_start_ms, sound.duration_ms) : 0;

  const commentAuthorIds = [...new Set(comments.map((c) => c.author_id))];
  const mediaIds = postMedia.map((pm) => pm.media_id);

  const [commentAuthors, commentAuthorScores, commentReactions, commentPhotos, hotspots, buildParts] =
    await Promise.all([
      getProfilesByIds(supabase, commentAuthorIds),
      // The post's author too, for the rank ring around their avatar.
      getBestRatingScoresByOwnerIds(supabase, [...new Set([...commentAuthorIds, post.author_id])]),
      // Best-effort: comments still show if reactions can't load.
      getReactionSummaries(supabase, "comment", comments.map((c) => c.id), user?.id ?? null).catch(
        () => new Map<string, ReactionSummary>(),
      ),
      getCommentPhotos(supabase, comments).catch(() => new Map<string, CommentPhoto>()),
      post.post_type === "photo" ? listHotspotsForMedia(supabase, mediaIds) : Promise.resolve([]),
      vehicle
        ? getActiveBuild(supabase, vehicle.id).then((build) => (build ? listBuildParts(supabase, build.id) : []))
        : Promise.resolve([]),
    ]);

  const commentAuthorById = new Map(commentAuthors.map((p) => [p.id, p]));
  // Every avatar on the page in one query: the commenters' and the author's.
  const avatarIds = [
    ...new Set(
      [...commentAuthors.map((p) => p.avatar_media_id), author?.avatar_media_id].filter((id): id is string =>
        Boolean(id),
      ),
    ),
  ];
  const [avatarMedia, linkedParts] = await Promise.all([
    getMediaByIds(supabase, avatarIds).catch(() => []),
    getPartsByIds(
      supabase,
      buildParts.map((bp) => bp.part_id).filter((id): id is string => Boolean(id)),
    ),
  ]);
  const avatarUrlByMediaId = new Map(avatarMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));
  const commentsWithAuthor = comments.map((c) => {
    const authorProfile = commentAuthorById.get(c.author_id);
    return {
      ...c,
      authorUsername: authorProfile?.username ?? "unknown",
      authorDisplayName: authorProfile?.display_name ?? null,
      authorAvatarUrl: authorProfile?.avatar_media_id
        ? (avatarUrlByMediaId.get(authorProfile.avatar_media_id) ?? null)
        : null,
      authorIsVerified: authorProfile?.is_verified ?? false,
      authorRatingScore: commentAuthorScores.get(c.author_id) ?? null,
      reactions: commentReactions.get(c.id) ?? NO_REACTIONS,
      photo: commentPhotos.get(c.id) ?? null,
    };
  });

  const isOwner = user?.id === post.author_id;
  const vehicleTitle = vehicle
    ? vehicle.nickname || `${vehicle.make} ${vehicle.model}`
    : null;

  const buildPartById = new Map(buildParts.map((bp) => [bp.id, bp]));
  const partById = new Map(linkedParts.map((p) => [p.id, p]));

  const photosWithHotspots = postMedia.map((pm) => ({
    mediaId: pm.media_id,
    url: publicMediaUrl(supabase, pm.media.storage_path),
    width: pm.media.width,
    height: pm.media.height,
    hotspots: hotspots
      .filter((h) => h.media_id === pm.media_id)
      .map((h) => {
        const buildPart = buildPartById.get(h.build_part_id);
        if (!buildPart) return null;
        return {
          id: h.id,
          x: h.x,
          y: h.y,
          buildPart,
          linkedPart: buildPart.part_id ? (partById.get(buildPart.part_id) ?? null) : null,
        };
      })
      .filter((h): h is NonNullable<typeof h> => h !== null),
  }));

  const authorAvatarUrl = author?.avatar_media_id
    ? (avatarUrlByMediaId.get(author.avatar_media_id) ?? null)
    : null;

  const authorUsername = author?.username ?? "unknown";
  const authorScore = commentAuthorScores.get(post.author_id) ?? null;

  return (
    // A post on its own page reads like a post in an app, not a card on a
    // web page: the author, the media edge to edge on a phone, one row of
    // actions, the caption, then the conversation.
    <article className="mx-auto w-full max-w-lg flex-1 pb-16 sm:px-6 sm:pt-8">
      <header className="flex items-center gap-3 px-4 py-3 sm:px-0">
        <Link href={`/u/${authorUsername}`} aria-label={`@${authorUsername}'s profile`} className="pressable flex-shrink-0">
          <RankFrame score={authorScore} compact hideBadge className="rounded-full">
            <Avatar username={authorUsername} avatarUrl={authorAvatarUrl} className="h-10 w-10 text-sm" />
          </RankFrame>
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <Link
              href={`/u/${authorUsername}`}
              className="flex min-w-0 items-center gap-1 text-[0.9375rem] font-semibold leading-tight"
            >
              <span className="truncate">{author?.display_name || authorUsername}</span>
              {author?.is_verified && <VerifiedBadge className="h-4 w-4 flex-shrink-0" />}
            </Link>
            {authorScore != null && (
              <span
                className="numeral flex-shrink-0 text-[0.8125rem] font-bold tracking-[-0.01em]"
                style={{ color: tierColorVar(rankForScore(authorScore)) }}
                aria-label={`Best build score ${formatScore(authorScore)}`}
              >
                {formatScore(authorScore)}
              </span>
            )}
          </div>
          <p className="mt-0.5 flex min-w-0 items-center gap-1 text-[0.8125rem] text-muted">
            {vehicleTitle && (
              <>
                <Link href={`/garage/${vehicle!.id}`} className="truncate font-medium text-foreground/80 hover:text-foreground">
                  {vehicleTitle}
                </Link>
                <span aria-hidden>·</span>
              </>
            )}
            <span className="flex-shrink-0" suppressHydrationWarning>
              {relativeTime(post.created_at)}
            </span>
          </p>
        </div>
        {user && (
          <PostOptionsButton
            postId={post.id}
            authorId={post.author_id}
            authorUsername={authorUsername}
            caption={post.caption}
            isOwnPost={isOwner}
            canReport={!isOwner}
          />
        )}
      </header>

      <div>
        {post.post_type === "video" && postMedia[0] ? (
          <VideoPlayer
            url={publicMediaUrl(supabase, postMedia[0].media.storage_path)}
            width={postMedia[0].media.width}
            height={postMedia[0].media.height}
          />
        ) : (
          <div className="relative">
            {soundUrl && <PostSoundPlayer url={soundUrl} startMs={soundStartMs} />}
            <PostPhotoView
              postId={post.id}
              photos={photosWithHotspots}
              isOwner={isOwner}
              canTag={isOwner && Boolean(vehicle)}
              availableParts={buildParts}
            />
          </div>
        )}
      </div>

      <div className="flex items-center gap-5 px-4 pt-2 sm:px-0">
        <LikeButton
          postId={post.id}
          initialLiked={likedIds.has(post.id)}
          initialCount={likeCount}
          isAuthenticated={Boolean(user)}
          iconClassName="h-[25px] w-[25px]"
        />
        <a
          href="#comments"
          aria-label={`${comments.length} ${comments.length === 1 ? "comment" : "comments"}`}
          className="pressable -m-2 flex min-h-11 items-center gap-1.5 p-2 text-[0.9375rem] font-semibold"
        >
          <CommentIcon className="h-[25px] w-[25px]" />
          {comments.length > 0 && <span className="numeral">{formatCompactNumber(comments.length)}</span>}
        </a>
        <span
          className="flex items-center gap-1.5 text-[0.875rem] font-medium text-muted"
          aria-label={`${formatCompactNumber(viewCount)} views`}
        >
          <EyeIcon className="h-[18px] w-[18px]" />
          <span className="numeral">{formatCompactNumber(viewCount)}</span>
        </span>
        <div className="flex-1" />
        <SaveButton
          postId={post.id}
          initialSaved={savedIds.has(post.id)}
          isAuthenticated={Boolean(user)}
          iconClassName="h-[25px] w-[25px]"
          className="-m-2 flex min-h-11 min-w-11 items-center justify-center p-2"
        />
      </div>

      {(post.caption || sound) && (
        <div className="px-4 pt-1 sm:px-0">
          {post.caption && (
            <div className="text-[0.9375rem] leading-relaxed">
              <Link href={`/u/${authorUsername}`} className="font-semibold">
                {authorUsername}
              </Link>
              {author?.is_verified && <VerifiedBadge className="ml-1 h-3.5 w-3.5 align-[-0.15em]" />}{" "}
              <CaptionText text={post.caption} className="inline break-words" />
            </div>
          )}
          {sound && (
            <Link
              href={`/sounds/${sound.id}`}
              className="mt-2 flex min-w-0 items-center gap-1.5 text-[0.8125rem] font-medium text-muted hover:text-foreground"
            >
              <MusicIcon className="h-3.5 w-3.5 flex-shrink-0" />
              <span className="truncate">
                {sound.title}
                {sound.artist_name ? ` · ${sound.artist_name}` : ""}
              </span>
            </Link>
          )}
        </div>
      )}

      <section id="comments" className="mx-4 mt-6 scroll-mt-20 border-t border-border pt-5 sm:mx-0">
        <h2 className="mb-4 flex items-baseline gap-2 text-[1.0625rem] font-semibold tracking-[-0.01em]">
          Comments
          {comments.length > 0 && (
            <span className="numeral text-[0.9375rem] font-medium text-muted">{comments.length}</span>
          )}
        </h2>
        <CommentList comments={commentsWithAuthor} postId={post.id} currentUserId={user?.id ?? null} />
        <div className="mt-6">
          {user ? (
            <CommentForm postId={post.id} userId={user.id} />
          ) : (
            <Link
              href={`/login?next=/p/${post.id}`}
              className="pressable flex h-11 items-center rounded-full bg-foreground/[0.06] px-4 text-[0.9375rem] text-muted"
            >
              Log in to comment
            </Link>
          )}
        </div>
      </section>
    </article>
  );
}
