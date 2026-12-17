"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { loadMoreFeedPostsAction, loadFeedByCategoryAction } from "@/features/feed/actions";
import { SwipeSlide } from "@/features/feed/swipe-slide";
import { SponsoredSlide, type SponsoredSlideData } from "@/features/feed/sponsored-slide";
import { DailyFeedSlide } from "@/features/daily/daily-teaser-card";
import { JustRatedSlide } from "@/features/feed/just-rated-slide";
import type { JustRatedSlideData } from "@/lib/feed/just-rated";
import type { DailyTeaser } from "@/lib/daily/teaser";
import type { BattleView } from "@/lib/battles/load";
import { BattleFeedSlide } from "@/features/battles/battle-feed-slide";
import { BATTLE_SLIDE_ATTR, BattleResultSlide } from "@/features/battles/battle-result-slide";
import { BATTLE_VOTED_EVENT, wasBattleVoted } from "@/lib/battles/seen";
import { CategoryFilterBar } from "@/features/feed/category-filter-bar";
import { StoriesPeek } from "@/features/stories/stories-peek";
import type { TrayPerson } from "@/lib/stories/load";
import { HEADER_HEIGHT } from "@/components/shell/tab-pager-shell";
import { useTabPagerContext } from "@/components/shell/tab-pager-context";
import { PULL_REFRESH_EVENT, type PullRefreshDetail } from "@/lib/shell/pull-refresh";
import type { VehicleCategory } from "@/lib/vehicles/category";
import type { PostCardData } from "@/features/feed/post-card";
import { keepFirstPost } from "@/features/feed/keep-first-post";
import { placeExtras } from "@/lib/feed/feed-extras";

type FeedExtra = { key: string; node: ReactNode };

// The extra cards' places come from placeExtras (lib/feed/feed-extras):
// the feed opens on a real post, then at most one extra every five
// posts. The ad, like before, is placed once per session, not
// re-injected as more posts load.

export function SwipeFeed({
  initialPosts,
  ad,
  daily = null,
  justRated = [],
  topBuilds = [],
  battle = null,
  battlesLeft = 0,
  battleResults = [],
  viewerUsername = null,
  isAuthenticated,
  storyTray = [],
}: {
  initialPosts: PostCardData[];
  ad: SponsoredSlideData | null;
  /** Today's Sorza Daily challenge, shown as the first slide. */
  daily?: DailyTeaser | null;
  /** Cars rated in the last few days, slotted between posts. */
  justRated?: JustRatedSlideData[];
  /** The top of the leaderboard, opening the feed for a new viewer. */
  topBuilds?: JustRatedSlideData[];
  /** Today's Build Battle, leading the feed until you've voted. */
  battle?: BattleView | null;
  /** Today's other battles still waiting on a vote. */
  battlesLeft?: number;
  /** Yesterday's battles that anyone voted in: their result reveals, in
   * order, leading the feed. Empty once this device has seen that day's. */
  battleResults?: BattleView[];
  viewerUsername?: string | null;
  isAuthenticated: boolean;
  /** Stories from you and people you follow, for the pill at the start
   * of the filter row. */
  storyTray?: TrayPerson[];
}) {
  const [category, setCategory] = useState<VehicleCategory | null>(null);
  const [posts, setPosts] = useState(initialPosts);
  const [isLoading, setIsLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialPosts.length > 0);
  // Instant open (components/shell/instant-open.tsx) shows the feed saved
  // last time, then refreshes the page a moment later: the fresh posts
  // take over, as long as you haven't started scrolling yet. The post on
  // screen stays put (in its fresh form when it's still in the list), so
  // the video you're watching doesn't swap for another one a second in;
  // the fresh ones follow it.
  const [shownInitial, setShownInitial] = useState(initialPosts);
  const [scrolled, setScrolled] = useState(false);
  // The category chips fade out once you start scrolling and come back
  // at the top of the feed, so a video plays without them over it.
  const [chipsHidden, setChipsHidden] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  if (initialPosts !== shownInitial) {
    setShownInitial(initialPosts);
    if (!scrolled && category === null) {
      setPosts(keepFirstPost(posts, initialPosts));
      setHasMore(initialPosts.length > 0);
    }
  }
  const sentinelRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { registerRefreshHandler } = useTabPagerContext();
  // Bumped whenever the list is replaced (refresh, category change). A
  // response that comes back for an older list is dropped — otherwise a
  // "load more" still in flight when the viewer refreshed would append
  // the old list's next page onto the fresh one.
  const generationRef = useRef(0);
  // Bumped a few seconds after a page fails to load, which re-arms the
  // observer below: without it a failed page left the sentinel on screen
  // with nothing to fire it again, and the feed just ended there.
  const [loadRetry, setLoadRetry] = useState(0);

  // Today's battle leads the feed until you've voted. Voting in this open
  // feed (or on the battle page) doesn't rebuild it, so once you have, the
  // card leaves as soon as it's off screen, never while you're looking
  // at it. Owners keep theirs, to share.
  const [battleDone, setBattleDone] = useState(false);
  const scrollFixRef = useRef(0);
  useEffect(() => {
    if (!battle || battle.isOwner || battleDone) return;
    const container = scrollContainerRef.current;
    const slide = container?.querySelector<HTMLElement>(`[${BATTLE_SLIDE_ATTR}]`);
    if (!container || !slide) return;
    let visible = true;
    const retire = () => {
      if (visible || !wasBattleVoted(battle.id)) return;
      // Above where you are: take its height back off the scroll, so the
      // post on screen stays exactly where it is.
      if (slide.getBoundingClientRect().bottom <= container.getBoundingClientRect().top + 1) {
        scrollFixRef.current = slide.offsetHeight;
      }
      setBattleDone(true);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        retire();
      },
      { root: container, threshold: 0 },
    );
    io.observe(slide);
    window.addEventListener(BATTLE_VOTED_EVENT, retire);
    return () => {
      io.disconnect();
      window.removeEventListener(BATTLE_VOTED_EVENT, retire);
    };
  }, [battle, battleDone]);
  useLayoutEffect(() => {
    if (!battleDone || !scrollFixRef.current) return;
    const container = scrollContainerRef.current;
    if (container) container.scrollTop -= scrollFixRef.current;
    scrollFixRef.current = 0;
  }, [battleDone]);

  // Every post already loaded when the feed is refreshed. A refresh sends
  // them along (and every page after it does too) so they go to the back:
  // refreshing brings a different set of posts, signed in or not.
  const skipRef = useRef<string[]>([]);
  const postsRef = useRef(posts);
  useLayoutEffect(() => {
    postsRef.current = posts;
  }, [posts]);
  // The extra slides (the top builds, yesterday's battle results, the
  // just-rated cards) only show the first time; after a refresh it's
  // all new posts. Today's Daily and battle still lead until done.
  const [refreshedOnce, setRefreshedOnce] = useState(false);

  // Back to the unfiltered view, a fresh set of posts, top of the list.
  // Shared by tapping the already-active "For You" tab (top-tab-bar.tsx),
  // which shows a "Refreshing" pill, and pulling down at the top
  // (pull-to-refresh.tsx), which shows its own logo instead. Reads only
  // refs and state setters, so it never goes stale.
  const refreshFeed = useCallback((showPill: boolean): Promise<void> => {
    const generation = ++generationRef.current;
    const shown = postsRef.current.map((p) => p.post.id);
    skipRef.current = [...skipRef.current.filter((id) => !shown.includes(id)), ...shown].slice(-120);
    // Straight to the top, like TikTok: an instant jump (a smooth one
    // would have to glide past every post, and one-post-per-swipe
    // snapping can stop it partway).
    if (showPill) scrollContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
    setCategory(null);
    setIsLoading(true);
    if (showPill) setRefreshing(true);
    return loadFeedByCategoryAction(null, skipRef.current)
      .then((fresh) => {
        if (generation !== generationRef.current) return;
        setPosts(fresh);
        setHasMore(fresh.length > 0);
        setRefreshedOnce(true);
        scrollContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
      })
      // Offline or a server hiccup: the posts already loaded stay.
      .catch(() => {})
      .finally(() => {
        if (generation === generationRef.current) {
          setIsLoading(false);
          setRefreshing(false);
        }
      });
  }, []);

  useEffect(() => {
    registerRefreshHandler("/feed", () => void refreshFeed(true));
    return () => registerRefreshHandler("/feed", null);
  }, [registerRefreshHandler, refreshFeed]);

  // Pulling down on the feed refreshes it here, not by reloading the page.
  useEffect(() => {
    function onPull(e: Event) {
      const detail = (e as CustomEvent<PullRefreshDetail>).detail;
      const box = scrollContainerRef.current;
      if (!box || !detail.content || !(detail.content === box || detail.content.contains(box))) return;
      e.preventDefault();
      detail.promise = refreshFeed(false);
    }
    window.addEventListener(PULL_REFRESH_EVENT, onPull);
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onPull);
  }, [refreshFeed]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !isLoading) {
          setIsLoading(true);
          const last = posts[posts.length - 1];
          if (!last?.rankCursor) {
            setIsLoading(false);
            return;
          }
          const generation = generationRef.current;
          loadMoreFeedPostsAction(last.rankCursor, category, skipRef.current)
            .then((next) => {
              if (generation !== generationRef.current) return;
              // The ranking can shift between pages, so a post can come
              // back twice; a duplicate would also be a duplicate React key.
              setPosts((prev) => {
                const seen = new Set(prev.map((p) => p.post.id));
                return [...prev, ...next.filter((p) => !seen.has(p.post.id))];
              });
              setHasMore(next.length > 0);
            })
            .catch(() => {
              if (generation !== generationRef.current) return;
              window.setTimeout(() => setLoadRetry((n) => n + 1), 3000);
            })
            .finally(() => {
              if (generation === generationRef.current) setIsLoading(false);
            });
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts, hasMore, category, loadRetry]);


  // Every post by the blocked author, not just the one the menu was
  // opened on — blocking has to take effect in the feed immediately (App
  // Store guideline 1.2), not on the next fetch.
  function handleBlocked(authorId: string) {
    setPosts((prev) => prev.filter((p) => p.authorId !== authorId));
  }

  function handleDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.post.id !== postId));
  }

  function handleCategoryChange(next: VehicleCategory | null) {
    if (next === category) return;
    const previous = category;
    const generation = ++generationRef.current;
    setCategory(next);
    setIsLoading(true);
    loadFeedByCategoryAction(next, skipRef.current)
      .then((fresh) => {
        if (generation !== generationRef.current) return;
        setPosts(fresh);
        setHasMore(fresh.length > 0);
      })
      // Didn't load: the chip goes back to what's actually showing.
      .catch(() => {
        if (generation === generationRef.current) setCategory(previous);
      })
      .finally(() => {
        if (generation === generationRef.current) setIsLoading(false);
      });
  }

  // Full-bleed: the video fills whatever box the tab pager slot gives
  // this panel (tab-pager-shell.tsx pulls the whole pager up behind the
  // transparent top nav and sizes every slot to the same
  // bottom-nav-aware height) — this component no longer computes that
  // itself, it just fills its slot.
  const feedHeight = "h-full";

  // One queue for every extra card, most important first. Today's battle
  // and Daily stay until done (after a refresh too); the rest show only
  // on the first load, so a refresh is all new posts. Only on the
  // unfiltered view: none of them relate to a category filter.
  const candidates: (FeedExtra | null)[] =
    category !== null
      ? []
      : [
          battle && !battleDone
            ? {
                key: "battle",
                node: (
                  <BattleFeedSlide
                    view={battle}
                    more={battlesLeft}
                    isAuthenticated={isAuthenticated}
                    viewerUsername={viewerUsername}
                    slideHeight={feedHeight}
                  />
                ),
              }
            : null,
          daily ? { key: "daily", node: <DailyFeedSlide teaser={daily} slideHeight={feedHeight} /> } : null,
          battleResults.length > 0 && !refreshedOnce
            ? {
                key: "results",
                node: <BattleResultSlide views={battleResults} isAuthenticated={isAuthenticated} slideHeight={feedHeight} />,
              }
            : null,
          // Someone new gets the best build on SORZA instead of the
          // latest rated one: the bar, not whatever went up this week.
          topBuilds[0] && !refreshedOnce
            ? { key: `top-${topBuilds[0].vehicleId}`, node: <JustRatedSlide data={topBuilds[0]} slideHeight={feedHeight} /> }
            : justRated[0] && !refreshedOnce
            ? { key: `rated-${justRated[0].vehicleId}`, node: <JustRatedSlide data={justRated[0]} slideHeight={feedHeight} /> }
            : null,
          ad ? { key: "ad", node: <SponsoredSlide data={ad} slideHeight={feedHeight} /> } : null,
        ];
  const extras = candidates.filter((e): e is FeedExtra => e !== null);
  const extraAt = placeExtras(extras);

  return (
    <div className="relative h-full">
      {/* Floats over the video (sibling of the scroll container below,
          not inside it) so it stays put while swiping between videos —
          same reason the top tab bar isn't part of the scrolling page. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10" style={{ paddingTop: HEADER_HEIGHT }}>
        <div
          className={`transition-opacity duration-300 ease-out motion-reduce:transition-none ${
            chipsHidden ? "pointer-events-none opacity-0" : "pointer-events-auto opacity-100"
          }`}
          aria-hidden={chipsHidden || undefined}
          inert={chipsHidden || undefined}
        >
          <CategoryFilterBar
            selected={category}
            onSelect={handleCategoryChange}
            disabled={isLoading}
            leading={storyTray.length > 0 ? <StoriesPeek tray={storyTray} /> : null}
          />
        </div>
        {refreshing && (
          <div className="mt-2 flex justify-center" role="status">
            <span className="animate-fade-in flex items-center gap-2 rounded-full bg-black/60 px-3.5 py-1.5 text-[0.8125rem] font-semibold text-white">
              <Spinner className="h-3.5 w-3.5" />
              Refreshing
            </span>
          </div>
        )}
      </div>

      {posts.length === 0 ? (
        <div
          className={`flex ${feedHeight} flex-col items-center justify-center gap-4 text-center`}
        >
          <p className="text-lg font-medium">
            {category ? "No posts in this category yet" : "No posts yet"}
          </p>
          <p className="max-w-xs text-sm text-muted">
            {category
              ? "Try a different category, or check back later."
              : isAuthenticated
                ? "Share something from your garage to get the feed started."
                : "Log in to be the first to post."}
          </p>
          {!category && (
            <Link
              href={isAuthenticated ? "/feed/new" : "/login"}
              className="rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground"
            >
              {isAuthenticated ? "Create a post" : "Log in"}
            </Link>
          )}
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className={`feed-scroller no-scrollbar ${feedHeight} snap-y snap-mandatory overflow-y-auto`}
          onScroll={(event) => {
            if (!scrolled) setScrolled(true);
            const hide = event.currentTarget.scrollTop > 24;
            if (hide !== chipsHidden) setChipsHidden(hide);
          }}
          // pull-to-refresh opens its gap below the chips (2.75rem)
          data-pull-inset={44}
          // The tab bar and category chips float over the top of every
          // slide: a slide's own top-corner controls (Tap for sound, photo
          // count) sit below them instead of under them.
          style={{ "--slide-top-inset": `calc(${HEADER_HEIGHT} + 2.75rem)` } as CSSProperties}
        >
          {posts.map((post, index) => (
            <div key={post.post.id} className="contents">
              {extraAt.has(index) && <Fragment key={extraAt.get(index)!.key}>{extraAt.get(index)!.node}</Fragment>}
              <SwipeSlide data={post} slideHeight={feedHeight} onBlocked={handleBlocked} onDeleted={handleDeleted} />
            </div>
          ))}
          {/* A short feed that's run out still shows what's left at the
              end, rather than never reaching its spot. */}
          {!hasMore &&
            [...extraAt.entries()]
              .filter(([index]) => index >= posts.length)
              .map(([, extra]) => <Fragment key={extra.key}>{extra.node}</Fragment>)}
          {hasMore && <div ref={sentinelRef} className="h-1" />}
        </div>
      )}
    </div>
  );
}
