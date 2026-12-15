"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { requireConfirmedUser as requireUser } from "@/lib/auth/require-confirmed-user";
import { likePost, unlikePost } from "@/lib/db/likes";
import { savePost, unsavePost } from "@/lib/db/saves";
import { recordPostView } from "@/lib/db/post-views";
import { recordPostViewCompletion } from "@/lib/db/post-view-completions";
import { recordPostShare } from "@/lib/db/post-shares";
import { createComment, deleteComment, getCommentById, listCommentsByPost } from "@/lib/db/comments";
import { deletePost, getPostById, updatePostCaption } from "@/lib/db/posts";
import { listRankedFeedPosts } from "@/lib/ranking/ranked-feed";
import { createReport } from "@/lib/db/reports";
import { blockUser } from "@/lib/db/blocks";
import { getProfileByUserId, getProfilesByIds } from "@/lib/db/profiles";
import { listVehicleIdsByCategory } from "@/lib/db/vehicles";
import { getMediaById, getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { isUuid } from "@/lib/validation/uuid";
import { getCommentPhotos, type CommentPhoto } from "@/lib/db/comment-photos";
import { getBestRatingScoresByOwnerIds } from "@/lib/rating/best-build-scores";
import { validateComment } from "@/lib/validation/comment";
import { parseGifFromForm } from "@/lib/gifs";
import { validateCaption } from "@/lib/validation/post";
import { composePostCards } from "@/lib/feed/compose-post-cards";
import { sendPushToUser } from "@/lib/push/send";
import type { PushCategory } from "@/lib/db/notification-preferences";
import { isVehicleCategory, type VehicleCategory } from "@/lib/vehicles/category";
import type { PostCardData } from "@/features/feed/post-card";
import type { CommentWithAuthor } from "@/features/feed/comment-list";
import { getReactionSummaries } from "@/lib/db/reactions";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/reactions";

async function resolveCategoryVehicleIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  category: VehicleCategory | null,
): Promise<string[] | undefined> {
  if (!category) return undefined;
  return listVehicleIdsByCategory(supabase, category);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Posts already shown before a refresh, as sent by the client: only
 * well-formed ids, and only the most recent 120. */
function cleanSkipIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((id): id is string => typeof id === "string" && UUID.test(id)).slice(-120);
}

async function rankedFeedPage(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string | null,
  vehicleIds: string[] | undefined,
  cursor?: string | null,
  skipIds: string[] = [],
): Promise<PostCardData[]> {
  const { items } = await listRankedFeedPosts(supabase, { viewerId: userId, cursor, limit: 8, vehicleIds, skipIds });
  const cards = await composePostCards(supabase, items.map((item) => item.post), userId);
  return cards.map((card, i) => ({ ...card, rankCursor: items[i].cursor }));
}

export async function loadMoreFeedPostsAction(
  cursor: string,
  category?: string | null,
  skipIds?: string[],
): Promise<PostCardData[]> {
  const supabase = await createClient();
  const resolvedCategory = category && isVehicleCategory(category) ? category : null;
  const [user, vehicleIds] = await Promise.all([
    getCurrentUser(),
    resolveCategoryVehicleIds(supabase, resolvedCategory),
  ]);
  return rankedFeedPage(supabase, user?.id ?? null, vehicleIds, cursor, cleanSkipIds(skipIds));
}

/** Switching the FYP's category filter (category-filter-bar.tsx) replaces
 * the whole post list rather than appending to it — this is the initial
 * fetch for a newly-selected category, not pagination. */
export async function loadFeedByCategoryAction(
  category: string | null,
  skipIds?: string[],
): Promise<PostCardData[]> {
  const supabase = await createClient();
  const resolvedCategory = category && isVehicleCategory(category) ? category : null;
  const [user, vehicleIds] = await Promise.all([
    getCurrentUser(),
    resolveCategoryVehicleIds(supabase, resolvedCategory),
  ]);
  return rankedFeedPage(supabase, user?.id ?? null, vehicleIds, null, cleanSkipIds(skipIds));
}

/** Fire-and-forget from the client when a post becomes visible in the
 * feed. Swallows its own errors — a missed view shouldn't surface
 * anywhere in the UI. */
export async function recordViewAction(postId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return;
    await recordPostView(supabase, postId, user.id);
  } catch {
    // best-effort only
  }
}

/** Fire-and-forget from swipe-slide.tsx's VideoMedia when a video has
 * been watched all the way through — a stronger signal than the plain
 * view-ping above, feeding the feed ranking algorithm's engagement
 * score (feed-score.ts). */
export async function recordViewCompletionAction(postId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return;
    await recordPostViewCompletion(supabase, postId, user.id);
  } catch {
    // best-effort only
  }
}

/** Fire-and-forget from swipe-slide.tsx's ShareButton once a share
 * actually completes (the native share sheet was used, or the link was
 * copied) — silently no-ops when logged out, same as every other
 * best-effort feed signal. */
export async function recordShareAction(postId: string): Promise<void> {
  try {
    const supabase = await createClient();
    const user = await getCurrentUser();
    if (!user) return;
    await recordPostShare(supabase, postId, user.id);
  } catch {
    // best-effort only
  }
}

export async function toggleLikeAction(
  postId: string,
  isLiked: boolean,
): Promise<void> {
  const { supabase, user } = await requireUser();
  if (isLiked) {
    await unlikePost(supabase, user.id, postId);
  } else {
    // Only a new like notifies the author: a repeat (stale client state)
    // would otherwise send them the same "liked your post" twice.
    const added = await likePost(supabase, user.id, postId);
    if (added) after(() => notifyPostAuthor(supabase, postId, user.id, "liked your post", "likes"));
  }
  // No revalidatePath: in a server action any revalidation makes Next
  // re-render the whole page you're on and send it back with the reply.
  // On the feed that was the entire feed, on every like. The heart and
  // count are already updated in place (LikeButton), and pages are
  // fetched fresh when you open them.
}

/** Fire-and-forget push to a post's author — never blocks or fails the
 * action that triggered it. Skips self-notifications the same way the
 * database triggers that create the in-app notification rows already do. */
async function notifyPostAuthor(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  postId: string,
  actorId: string,
  verb: string,
  category: PushCategory,
): Promise<void> {
  try {
    const post = await getPostById(supabase, postId);
    if (!post || post.author_id === actorId) return;
    const actor = await getProfileByUserId(supabase, actorId);
    await sendPushToUser(post.author_id, {
      title: "SORZA",
      body: `@${actor?.username ?? "Someone"} ${verb}`,
      url: `/p/${postId}`,
    }, category);
  } catch {
    // best-effort only
  }
}

export async function toggleSaveAction(
  postId: string,
  isSaved: boolean,
): Promise<void> {
  const { supabase, user } = await requireUser();
  if (isSaved) {
    await unsavePost(supabase, user.id, postId);
  } else {
    await savePost(supabase, user.id, postId);
  }
  // No revalidatePath, for the same reason as toggleLikeAction: saving
  // from the feed re-rendered the whole feed and sent it back, and an
  // untouched feed then swapped to that freshly ranked list. The bookmark
  // updates in place (SaveButton); /saved is rendered fresh when opened.
}

export interface CommentSheetData {
  comments: CommentWithAuthor[];
  currentUserId: string | null;
  /** The viewer, for the avatar beside the comment box. */
  currentUser: { username: string; avatarUrl: string | null } | null;
}

/** Loads a post's comments on demand for the feed's slide-up comment
 * sheet — the feed itself only ever fetches counts, never full comment
 * threads, for every post up front. */
export async function listCommentsForSheetAction(postId: string): Promise<CommentSheetData> {
  const supabase = await createClient();
  const [user, comments] = await Promise.all([
    getCurrentUser(),
    listCommentsByPost(supabase, postId),
  ]);

  const authorIds = [...new Set(comments.map((c) => c.author_id))];
  const profileIds = user && !authorIds.includes(user.id) ? [...authorIds, user.id] : authorIds;
  const [authors, authorScores] = await Promise.all([
    getProfilesByIds(supabase, profileIds),
    getBestRatingScoresByOwnerIds(supabase, authorIds),
  ]);
  const authorById = new Map(authors.map((a) => [a.id, a]));
  const me = user ? authorById.get(user.id) : null;

  const avatarIds = authors.map((a) => a.avatar_media_id).filter((id): id is string => Boolean(id));
  const [avatarMedia, reactions, photos] = await Promise.all([
    getMediaByIds(supabase, avatarIds),
    // Best-effort: comments still show if reactions can't load.
    getReactionSummaries(supabase, "comment", comments.map((c) => c.id), user?.id ?? null).catch(() => new Map<string, ReactionSummary>()),
    getCommentPhotos(supabase, comments).catch(() => new Map<string, CommentPhoto>()),
  ]);
  const avatarUrlByMediaId = new Map(
    avatarMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );

  return {
    comments: comments.map((c) => {
      const author = authorById.get(c.author_id);
      return {
        ...c,
        authorUsername: author?.username ?? "unknown",
        authorDisplayName: author?.display_name ?? null,
        authorAvatarUrl: author?.avatar_media_id
          ? (avatarUrlByMediaId.get(author.avatar_media_id) ?? null)
          : null,
        authorIsVerified: author?.is_verified ?? false,
        authorRatingScore: authorScores.get(c.author_id) ?? null,
        reactions: reactions.get(c.id) ?? NO_REACTIONS,
        photo: photos.get(c.id) ?? null,
      };
    }),
    currentUserId: user?.id ?? null,
    currentUser: me
      ? { username: me.username, avatarUrl: me.avatar_media_id ? (avatarUrlByMediaId.get(me.avatar_media_id) ?? null) : null }
      : null,
  };
}

export interface CommentFormState {
  error: string | null;
}

/** The post page's comment form: the comments there are drawn by the
 * server, so the page is refreshed with the new one. */
export async function createCommentAction(
  postId: string,
  parentId: string | null,
  _prevState: CommentFormState,
  formData: FormData,
): Promise<CommentFormState> {
  const result = await postComment(postId, parentId, formData);
  if (!result.error) revalidatePath(`/p/${postId}`);
  return result;
}

/** The feed's slide-up comment sheet, which reloads its own list after
 * posting. No revalidatePath: in an action that would make Next rebuild
 * the whole feed you're on and send it back, for nothing. */
export async function createSheetCommentAction(
  postId: string,
  parentId: string | null,
  _prevState: CommentFormState,
  formData: FormData,
): Promise<CommentFormState> {
  return postComment(postId, parentId, formData);
}

async function postComment(postId: string, parentId: string | null, formData: FormData): Promise<CommentFormState> {
  const body = String(formData.get("body") ?? "");
  const gif = parseGifFromForm(formData);
  if (gif === "invalid") return { error: "Couldn't post that GIF." };
  const rawMedia = String(formData.get("media_id") ?? "");
  const mediaId = !gif && isUuid(rawMedia) ? rawMedia : null;
  if (!gif) {
    // A photo's caption is optional; everything else needs words.
    const error = mediaId ? (body.trim().length > 2000 ? "That caption is too long." : null) : validateComment(body);
    if (error) return { error };
  }

  const { supabase, user } = await requireUser();

  // The photo has to be one you uploaded (the database checks too, 0134).
  if (mediaId) {
    const media = await getMediaById(supabase, mediaId).catch(() => null);
    if (!media || media.owner_id !== user.id || media.kind !== "image") {
      return { error: "That photo couldn't be attached. Try adding it again." };
    }
  }

  // RLS already blocks this insert outright for a banned account (see
  // migration 0055) — checked again here so the error actually says why,
  // instead of the generic catch-all below telling someone to "try
  // again" when retrying can never work.
  const profile = await getProfileByUserId(supabase, user.id);
  if (profile?.is_banned) {
    return { error: "Your account is restricted from commenting." };
  }

  try {
    await createComment(supabase, postId, user.id, body.trim(), parentId, gif, mediaId);
  } catch {
    return { error: "Couldn't post that comment. Try again in a bit." };
  }
  after(() => notifyPostAuthor(supabase, postId, user.id, "commented on your post", "comments"));
  if (parentId) {
    after(() => notifyParentCommentAuthor(supabase, postId, parentId, user.id));
  }
  return { error: null };
}

/** Fire-and-forget push to the comment being replied to — separate from
 * notifyPostAuthor above, which already covers every comment (reply or
 * not) as "commented on your post". Two guards keep this from ever
 * duplicating that one or notifying yourself: skipped when the reply is
 * to your own comment, and skipped when the parent comment's author is
 * the same person notifyPostAuthor already reached (the in-app version
 * of this same rule lives in handle_new_comment_reply, 0092). */
async function notifyParentCommentAuthor(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  postId: string,
  parentId: string,
  actorId: string,
): Promise<void> {
  try {
    const [parent, post] = await Promise.all([
      getCommentById(supabase, parentId),
      getPostById(supabase, postId),
    ]);
    if (!parent || parent.author_id === actorId) return;
    if (post && post.author_id === parent.author_id) return;
    const actor = await getProfileByUserId(supabase, actorId);
    await sendPushToUser(parent.author_id, {
      title: "SORZA",
      body: `@${actor?.username ?? "Someone"} replied to your comment`,
      url: `/p/${postId}`,
    }, "comments");
  } catch {
    // best-effort only
  }
}

/** No revalidatePath: the feed's comment sheet reloads its own list, and
 * the post page refreshes itself (DeleteCommentButton). Revalidating here
 * re-rendered the whole feed behind the sheet. RLS is what limits this to
 * your own comments. */
export async function deleteCommentAction(
  commentId: string,
  _postId: string,
): Promise<{ error: string | null }> {
  const { supabase } = await requireUser();
  try {
    await deleteComment(supabase, commentId);
  } catch {
    return { error: "Couldn't delete that comment." };
  }
  return { error: null };
}

/** The caller decides where you land afterwards (PostContextMenu): the
 * feed just drops the slide, the post page leaves for the feed. A
 * redirect here sent the feed to itself and left the deleted post on
 * screen with the sheet still open. */
export async function deletePostAction(postId: string): Promise<{ error: string | null }> {
  const { supabase } = await requireUser();
  try {
    await deletePost(supabase, postId);
  } catch {
    return { error: "Couldn't delete that post. Try again." };
  }
  // Clears every cached page (staleTimes keeps them 10 minutes), so the
  // post doesn't linger on a profile grid you go back to.
  revalidatePath("/feed");
  return { error: null };
}

export interface UpdateCaptionResult {
  error?: string;
}

export async function updateCaptionAction(postId: string, caption: string): Promise<UpdateCaptionResult> {
  const trimmed = caption.trim();
  const validationError = validateCaption(trimmed);
  if (validationError) return { error: validationError };

  const { supabase } = await requireUser();
  try {
    await updatePostCaption(supabase, postId, trimmed || null);
  } catch {
    return { error: "Couldn't update that caption. Try again." };
  }
  revalidatePath(`/p/${postId}`);
  revalidatePath("/feed");
  return {};
}

const REPORT_REASONS = [
  "spam",
  "harassment",
  "inappropriate",
  "fake_ownership",
  "impersonation",
  "other",
] as const;

export interface ReportFormState {
  error: string | null;
  success: boolean;
}

export async function createReportAction(
  targetType: "post" | "comment" | "vehicle" | "profile" | "shop_review" | "daily_submission" | "rating_reason",
  targetId: string,
  _prevState: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const reason = String(formData.get("reason") ?? "");
  if (!REPORT_REASONS.includes(reason as (typeof REPORT_REASONS)[number])) {
    return { error: "Please choose a reason.", success: false };
  }

  const { supabase, user } = await requireUser();
  try {
    await createReport(supabase, {
      reporter_id: user.id,
      target_type: targetType,
      target_id: targetId,
      reason,
    });
  } catch {
    return { error: "Couldn't file that report. Try again in a bit.", success: false };
  }

  return { error: null, success: true };
}

/** Block from the feed. App Store guideline 1.2 asks that blocking an
 * abusive user also tell the developer about the content that prompted
 * it, so this files a report against the post alongside the block — it
 * lands in the same admin queue as any other report. The report is
 * best-effort: a failure there must never undo or block the block itself,
 * which is the part that protects the viewer. */
export async function blockAuthorFromPostAction(
  authorId: string,
  authorUsername: string,
  postId: string,
): Promise<{ error: string | null }> {
  const { supabase, user } = await requireUser();
  if (authorId === user.id) return { error: "You can't block yourself." };

  try {
    await blockUser(supabase, user.id, authorId);
  } catch (err) {
    // 23505 = already blocked, which is the end state this wanted anyway.
    if ((err as { code?: string }).code !== "23505") {
      return { error: "Couldn't block that account. Try again in a bit." };
    }
  }

  try {
    await createReport(supabase, {
      reporter_id: user.id,
      target_type: "post",
      target_id: postId,
      reason: "user_blocked",
    });
  } catch {
    // best-effort only
  }

  revalidatePath(`/u/${authorUsername}`);
  return { error: null };
}
