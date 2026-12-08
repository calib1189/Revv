// Where a page's back button goes. Back through history when this visit
// got here from another page of the app; otherwise (opened straight
// from a link, a notification, a fresh launch) the page's parent, so
// back never leaves the app or does nothing.

let navigatedInApp = false;

/** Called on every in-app route change after the first page. */
export function noteInAppNavigation() {
  navigatedInApp = true;
}

/** Whether history.back() lands on another page of this visit. */
export function canGoBackInApp(): boolean {
  return navigatedInApp && typeof window !== "undefined" && window.history.length > 1;
}

/** The page a sub-page belongs under, for when there's no history. */
export function parentPathFor(pathname: string): string {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return "/feed";
  const [first, second] = parts;
  switch (first) {
    case "garage":
      // A car's own pages (edit, a build review) go back to the car.
      if (second && parts.length > 2) return `/garage/${second}`;
      return "/garage";
    case "settings":
      return parts.length > 1 ? "/settings" : "/feed";
    case "crews":
      if (second && parts.length > 2) return `/crews/${second}`;
      return "/crews";
    case "messages":
      return "/messages";
    case "notifications":
      return "/messages";
    case "discover":
      return "/discover";
    case "daily":
      return parts.length > 1 ? "/daily" : "/feed";
    case "battle":
      return parts.length > 1 ? "/battle" : "/leaderboard";
    case "u":
      if (second && parts.length > 2) return `/u/${second}`;
      return "/friends";
    case "sounds":
      return "/feed";
    case "legal":
      return "/settings";
    default:
      return "/feed";
  }
}
