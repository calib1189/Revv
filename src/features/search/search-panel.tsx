"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { searchProfilesByUsername, getProfilesByIds } from "@/lib/db/profiles";
import { searchPosts } from "@/lib/db/posts";
import { listPostMediaForPosts } from "@/lib/db/post-media";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { PeopleList } from "@/features/profile/people-list";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { EmptyState } from "@/components/ui/empty-state";
import { Spinner } from "@/components/ui/spinner";
import { MediaImg } from "@/components/ui/media-img";
import { VideoThumbnail } from "@/features/profile/video-thumbnail";
import { SearchIcon, PlayIcon, CloseIcon } from "@/components/ui/icons";
import type { Profile } from "@/lib/db/profiles";

interface PostResult {
  id: string;
  authorUsername: string;
  thumbnailUrl: string | null;
  isVideo: boolean;
}

/** `explore` is what shows before anything is typed (server-rendered by
 * the page, see search-explore.tsx). */
export function SearchPanel({ explore }: { explore?: ReactNode }) {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"accounts" | "posts">("accounts");
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<PostResult[]>([]);
  const [avatarUrlById, setAvatarUrlById] = useState<Record<string, string | null>>({});
  const [searchedQuery, setSearchedQuery] = useState<string | null>(null);
  const [failedQuery, setFailedQuery] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;

    // A slower, older search finishing after a newer one used to replace
    // the newer results and leave the spinner up for good.
    let cancelled = false;
    const timeout = setTimeout(async () => {
      try {
        const supabase = createClient();
        const [profileResults, postResults] = await Promise.all([
          searchProfilesByUsername(supabase, trimmed),
          searchPosts(supabase, trimmed),
        ]);
        const [media, authors, avatars] = await Promise.all([
          postResults.length > 0 ? listPostMediaForPosts(supabase, postResults.map((p) => p.id)) : Promise.resolve([]),
          postResults.length > 0
            ? getProfilesByIds(supabase, [...new Set(postResults.map((p) => p.author_id))])
            : Promise.resolve([]),
          // Best-effort: a missing avatar falls back to the initial.
          getMediaByIds(
            supabase,
            profileResults.map((p) => p.avatar_media_id).filter((id): id is string => Boolean(id)),
          ).catch(() => []),
        ]);
        if (cancelled) return;

        const authorUsernameById = new Map(authors.map((a) => [a.id, a.username]));
        const firstMediaByPost = new Map<string, (typeof media)[number]>();
        for (const item of media) {
          if (!firstMediaByPost.has(item.post_id)) firstMediaByPost.set(item.post_id, item);
        }
        const avatarUrlByMediaId = new Map(avatars.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));

        setProfiles(profileResults);
        setAvatarUrlById(
          Object.fromEntries(
            profileResults.map((p) => [
              p.id,
              p.avatar_media_id ? (avatarUrlByMediaId.get(p.avatar_media_id) ?? null) : null,
            ]),
          ),
        );
        setPosts(
          postResults.map((post) => {
            const firstMedia = firstMediaByPost.get(post.id);
            return {
              id: post.id,
              authorUsername: authorUsernameById.get(post.author_id) ?? "unknown",
              thumbnailUrl: firstMedia ? publicMediaUrl(supabase, firstMedia.media.storage_path) : null,
              isVideo: post.post_type === "video",
            };
          }),
        );
        setFailedQuery(null);
        setSearchedQuery(trimmed);
      } catch {
        if (!cancelled) setFailedQuery(trimmed);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [query]);

  const trimmedQuery = query.trim();
  const searchFailed = Boolean(trimmedQuery) && failedQuery === trimmedQuery;
  const isSearching = Boolean(trimmedQuery) && searchedQuery !== trimmedQuery && !searchFailed;
  const hasSearched = Boolean(trimmedQuery) && searchedQuery === trimmedQuery;

  return (
    <div>
      {/* iOS search field: a tinted rounded rectangle, glyph inside,
          clear button once there's text. */}
      <div
        className="flex h-11 items-center gap-2 rounded-[12px] px-3"
        style={{ background: "var(--segment-track)" }}
      >
        <SearchIcon className="h-[18px] w-[18px] flex-shrink-0 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Accounts, cars, #hashtags"
          autoFocus
          aria-label="Search"
          className="w-full bg-transparent text-foreground placeholder:text-muted/60 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          // A 20px glyph in a 44px tap area.
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="-mr-3 flex h-11 w-11 flex-shrink-0 items-center justify-center"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-muted/60 text-background">
              <CloseIcon className="h-3 w-3" />
            </span>
          </button>
        )}
      </div>

      {!trimmedQuery &&
        (explore ?? (
          <EmptyState
            icon={<SearchIcon />}
            title="Search SORZA"
            body="Find builders by username, or posts by car, caption, or #hashtag."
          />
        ))}

      {trimmedQuery && (
        <>
          <SegmentedControl
            className="mt-4"
            options={[
              { value: "accounts", label: hasSearched ? `Accounts · ${profiles.length}` : "Accounts" },
              { value: "posts", label: hasSearched ? `Posts · ${posts.length}` : "Posts" },
            ]}
            value={tab}
            onChange={setTab}
          />

          <div className="mt-5">
            {searchFailed ? (
              <EmptyState title="Couldn't search" body="Check your connection and try again." />
            ) : isSearching ? (
              <div className="flex justify-center py-12">
                <Spinner className="h-5 w-5 text-muted" />
              </div>
            ) : tab === "accounts" ? (
              profiles.length > 0 ? (
                <PeopleList profiles={profiles} avatarUrlById={avatarUrlById} />
              ) : hasSearched ? (
                <EmptyState title="No accounts" body={`Nothing matches “${trimmedQuery}”.`} />
              ) : null
            ) : posts.length > 0 ? (
              <div className="grid grid-cols-3 gap-[3px] overflow-hidden rounded-[16px]">
                {posts.map((post) => (
                  <Link
                    key={post.id}
                    href={`/p/${post.id}`}
                    className="group relative aspect-[3/4] overflow-hidden bg-surface"
                  >
                    {post.thumbnailUrl && post.isVideo ? (
                      <VideoThumbnail url={post.thumbnailUrl} className="h-full w-full object-cover" />
                    ) : post.thumbnailUrl ? (
                      <MediaImg
                        src={post.thumbnailUrl}
                        sizes="(min-width: 640px) 200px, 33vw"
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full" />
                    )}
                    {post.isVideo && (
                      <PlayIcon className="absolute right-1.5 top-1.5 h-3.5 w-3.5 text-white drop-shadow" />
                    )}
                    <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-1.5 pb-1 pt-3 text-[11px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                      @{post.authorUsername}
                    </span>
                  </Link>
                ))}
              </div>
            ) : hasSearched ? (
              <EmptyState title="No posts" body={`Nothing matches “${trimmedQuery}”.`} />
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
