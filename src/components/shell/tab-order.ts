/** The single source of truth for tab order — TopTabBar's index-based
 * active/immersive lookups and TabPagerShell's actual panel order both
 * depend on this exact sequence matching; drifting the two apart would
 * make the tab bar highlight (and immersive-header toggle) point at the
 * wrong panel without either side raising an error about it. */
// Garage leads the loop (Add car -> Build garage -> Rating -> Post ->
// ... -> Leaderboard), so it leads the tab order too — back as a real
// swipeable panel after a brief stint as a standalone route reached only
// via Profile. GaragePageContent was always written pager-safe (see its
// own doc comment) even while pulled out of this array, so restoring it
// here was a one-line change, not a rebuild.
//
// Feed sits last, at the far right: nothing is beyond it, so a swipe left
// on a post is free to open its creator's profile, the way TikTok's does
// (features/feed/swipe-to-profile.ts). Swiping right from the Feed still
// pages back through the tabs.
export const TAB_HREFS = ["/garage", "/discover", "/leaderboard", "/feed"] as const;

/** Which panel a freshly mounted pager starts on: the tab the address bar
 * names, else the route's own tab. They differ after a swipe: the swipe
 * rewrites the URL (history.replaceState) but Next.js keeps the route it
 * was opened on, so going back to that history entry, or a bfcache
 * restore, renders the original route's page (say /feed) under a /garage
 * URL. Starting from the route alone put you on the Feed. */
export function pagerStartIndex(hrefs: readonly string[], pathname: string, routeHref: string): number {
  const fromUrl = hrefs.indexOf(pathname);
  if (fromUrl >= 0) return fromUrl;
  return Math.max(0, hrefs.indexOf(routeHref));
}
