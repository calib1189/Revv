import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Post } from "@/lib/db/posts";
import { getLikeCountsForPosts } from "@/lib/db/likes";
import { getCommentCountsForPosts } from "@/lib/db/comments";
import { getSaveCountsForPosts } from "@/lib/db/saves";
import { getLastViewedAt, getViewCountsForPosts } from "@/lib/db/post-views";
import { getShareCountsForPosts } from "@/lib/db/post-shares";
import { getCompletionCountsForPosts } from "@/lib/db/post-view-completions";
import { getViewerAffinity, EMPTY_AFFINITY } from "@/lib/ranking/viewer-affinity";
import { computeHotScore, NO_AFFINITY, type ViewerAffinity } from "@/lib/ranking/feed-score";
import { listFollowingIds } from "@/lib/db/follows";
import { listBlockedEitherDirection } from "@/lib/db/blocks";
import { compareForViewer, isAfterCursor } from "@/lib/ranking/seen-order";

// Bounds the ranking computation to posts from the last month, capped at
// a fixed count — the "For You" feed re-ranks live on every request
// (there's no stored ranking to keep in sync), so this candidate window
// is what keeps that bounded regardless of how many posts have ever
// been made. A post older than this simply stops being a feed
// candidate at all, the same trade-off Reddit/Hacker News-style hot
// rankings make; it isn't a fitness statement about the post.
const CANDIDATE_WINDOW_DAYS = 30;
const CANDIDATE_MAX = 400;

// Likes, comments, views, shares and completions are all publicly
// readable, so every viewer counts the same rows. Recounting them for
// 400 posts on every feed request was most of the feed's load time, so
// the totals are shared across requests for a minute. They only feed
// the ranking (shown counts come from elsewhere), so a minute-old total
// just means a post climbs a minute later. Saves stay per request: RLS
// lets a viewer read only their own.
const PUBLIC_COUNTS_TTL_MS = 60_000;

interface PublicCounts {
  likes: Map<string, number>;
  comments: Map<string, number>;
  views: Map<string, number>;
  shares: Map<string, number>;
  completions: Map<string, number>;
}

// Per post window: the main feed is one window, each filtered feed
// (a vehicle's posts) another. Oldest entry goes first past the cap.
const PUBLIC_COUNTS_MAX_ENTRIES = 20;
const publicCountsCache = new Map<string, { at: number; value: Promise<PublicCounts> }>();

function getPublicCounts(supabase: SupabaseClient<Database>, postIds: string[]): Promise<PublicCounts> {
  const key = postIds.join(",");
  const now = Date.now();
  const hit = publicCountsCache.get(key);
  if (hit && now - hit.at < PUBLIC_COUNTS_TTL_MS) return hit.value;
  const value = Promise.all([
    getLikeCountsForPosts(supabase, postIds),
    getCommentCountsForPosts(supabase, postIds),
    getViewCountsForPosts(supabase, postIds),
    getShareCountsForPosts(supabase, postIds),
    getCompletionCountsForPosts(supabase, postIds),
  ]).then(([likes, comments, views, shares, completions]) => ({ likes, comments, views, shares, completions }));
  const entry = { at: now, value };
  publicCountsCache.delete(key);
  publicCountsCache.set(key, entry);
  while (publicCountsCache.size > PUBLIC_COUNTS_MAX_ENTRIES) {
    const oldest = publicCountsCache.keys().next().value;
    if (oldest === undefined) break;
    publicCountsCache.delete(oldest);
  }
  // A failed count isn't kept: the next request tries again.
  value.catch(() => {
    if (publicCountsCache.get(key) === entry) publicCountsCache.delete(key);
  });
  return value;
}

export interface RankedFeedCursor {
  score: number;
  postId: string;
  /** Whether that post was in the already-seen group. */
  seen: boolean;
  /** When the viewer last watched that post (ms), 0 if never. */
  lastSeenAt: number;
  /** When this scroll session's first page loaded: "seen" means viewed
   * before then, so posts watched while scrolling don't move to the
   * seen group mid-session and come round a second time. */
  asOf: string;
}

export interface RankedFeedItem {
  post: Post;
  /** Opaque — callers just pass this back verbatim as the next page's
   * cursor, never decode it themselves. Encodes the score this post was
   * ranked at, so pagination continues "everything ranked lower than
   * what you've already seen" rather than a created_at cutoff, which
   * would put the feed back in plain chronological order. */
  cursor: string;
}

export interface RankedFeedResult {
  items: RankedFeedItem[];
  hasMore: boolean;
}

function encodeCursor(cursor: RankedFeedCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

function decodeCursor(raw: string): RankedFeedCursor | null {
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<RankedFeedCursor>;
    if (typeof parsed.score === "number" && typeof parsed.postId === "string") {
      // Cursors from before the seen ordering have neither field.
      const asOf =
        typeof parsed.asOf === "string" && !Number.isNaN(Date.parse(parsed.asOf))
          ? new Date(parsed.asOf).toISOString()
          : new Date().toISOString();
      return { score: parsed.score, postId: parsed.postId, seen: parsed.seen === true, lastSeenAt: typeof parsed.lastSeenAt === "number" ? parsed.lastSeenAt : 0, asOf };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * The main feed's actual ranking — replaces plain reverse-chronological
 * order with a per-viewer "hot score" (see feed-score.ts) computed live
 * from real engagement rows, with every post the viewer hasn't watched
 * yet ahead of the ones they have (seen-order.ts). No ranking state is ever stored: every
 * request re-fetches the candidate window, re-counts engagement, and
 * re-scores, which is also why the score naturally drifts a little
 * between page loads as posts age and accumulate more engagement — the
 * same behavior any live-ranked feed has (a pull-to-refresh a minute
 * later isn't guaranteed to look identical), not a bug in the
 * pagination.
 */
export async function listRankedFeedPosts(
  supabase: SupabaseClient<Database>,
  {
    viewerId,
    cursor,
    limit = 8,
    vehicleIds,
    skipIds = [],
  }: {
    viewerId: string | null;
    cursor?: string | null;
    limit?: number;
    vehicleIds?: string[];
    /** Posts the viewer already had on screen before refreshing the feed:
     * they go to the very back (after everything watched before), so a
     * refresh brings a different set, signed in or not. Oldest-skipped
     * first; the caller sends the same list with every page. */
    skipIds?: string[];
  },
): Promise<RankedFeedResult> {
  if (vehicleIds && vehicleIds.length === 0) return { items: [], hasMore: false };
  const decoded = cursor ? decodeCursor(cursor) : null;
  const asOf = decoded?.asOf ?? new Date().toISOString();

  const since = new Date(Date.now() - CANDIDATE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  let query = supabase
    .from("posts")
    .select("*")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(CANDIDATE_MAX);
  if (vehicleIds) query = query.in("vehicle_id", vehicleIds);

  // Who's blocked doesn't depend on the posts, so it's read alongside them.
  const blockedPromise = viewerId ? listBlockedEitherDirection(supabase) : Promise.resolve(null);
  const [{ data: rawCandidates, error }, blockedList] = await Promise.all([query, blockedPromise]);
  if (error) throw error;
  if (rawCandidates.length === 0) return { items: [], hasMore: false };

  // Blocking hides a pair's content from each other everywhere, not
  // just DMs — a blocked/blocking author's posts are filtered out of
  // the feed entirely, in both directions, before they're ever scored.
  const blockedIds = blockedList ? new Set(blockedList) : null;
  const candidates =
    blockedIds && blockedIds.size > 0
      ? rawCandidates.filter((post) => !blockedIds.has(post.author_id))
      : rawCandidates;
  if (candidates.length === 0) return { items: [], hasMore: false };

  const postIds = candidates.map((p) => p.id);
  // Keyed on the unfiltered window so every viewer shares one entry.
  const publicCountsPromise = getPublicCounts(
    supabase,
    rawCandidates.map((p) => p.id),
  );
  const candidateVehicleIds = [
    ...new Set(candidates.map((p) => p.vehicle_id).filter((id): id is string => Boolean(id))),
  ];

  const [
    { likes: likeCounts, comments: commentCounts, views: viewCounts, shares: shareCounts, completions: completionCounts },
    saveCounts,
    lastSeen,
    affinity,
    followingIds,
    vehicleRows,
  ] = await Promise.all([
    publicCountsPromise,
    getSaveCountsForPosts(supabase, postIds),
    viewerId ? getLastViewedAt(supabase, viewerId, postIds, asOf) : Promise.resolve(new Map<string, number>()),
    viewerId ? getViewerAffinity(supabase, viewerId) : Promise.resolve(EMPTY_AFFINITY),
    viewerId ? listFollowingIds(supabase, viewerId) : Promise.resolve([] as string[]),
    candidateVehicleIds.length > 0
      ? supabase.from("vehicles").select("id, category, make").in("id", candidateVehicleIds)
      : Promise.resolve({ data: [] as { id: string; category: string; make: string | null }[], error: null }),
  ]);
  if (vehicleRows.error) throw vehicleRows.error;
  const followingSet = new Set(followingIds);

  const asOfMs = Date.parse(asOf);
  const skipOrder = new Map(skipIds.map((id, i) => [id, i]));
  const vehicleById = new Map((vehicleRows.data ?? []).map((v) => [v.id, v]));
  const now = Date.now();

  const scored = candidates.map((post) => {
    const vehicle = post.vehicle_id ? vehicleById.get(post.vehicle_id) : null;
    const postAffinity: ViewerAffinity = {
      matchesCategory: vehicle ? affinity.categories.has(vehicle.category) : NO_AFFINITY.matchesCategory,
      matchesMake: vehicle
        ? Boolean(vehicle.make) && affinity.makes.has(vehicle.make!.toLowerCase())
        : NO_AFFINITY.matchesMake,
      isFollowedAuthor: followingSet.has(post.author_id),
    };
    const ageHours = (now - new Date(post.created_at).getTime()) / (1000 * 60 * 60);
    const score = computeHotScore(
      {
        views: viewCounts.get(post.id) ?? 0,
        likes: likeCounts.get(post.id) ?? 0,
        comments: commentCounts.get(post.id) ?? 0,
        saves: saveCounts.get(post.id) ?? 0,
        shares: shareCounts.get(post.id) ?? 0,
        completions: completionCounts.get(post.id) ?? 0,
        ageHours,
      },
      postAffinity,
    );
    // A skipped post ranks as watched just after this session began, in
    // the order it was skipped: behind every post watched before.
    const skipAt = skipOrder.get(post.id);
    const lastSeenAt = skipAt !== undefined ? asOfMs + 1 + skipAt : (lastSeen.get(post.id) ?? 0);
    return { post, id: post.id, score, seen: lastSeenAt > 0, lastSeenAt };
  });

  // Posts the viewer hasn't watched first by descending score, then the
  // ones they have, watched longest ago first; tie-broken by id so the cursor logic below has
  // a strict total order to work with (seen-order.ts).
  scored.sort(compareForViewer);

  const remaining = decoded ? scored.filter((item) => isAfterCursor(item, decoded)) : scored;

  const page = remaining.slice(0, limit);
  return {
    items: page.map((item) => ({
      post: item.post,
      cursor: encodeCursor({ score: item.score, postId: item.post.id, seen: item.seen, lastSeenAt: item.lastSeenAt, asOf }),
    })),
    hasMore: remaining.length > limit,
  };
}
