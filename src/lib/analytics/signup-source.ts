/** Where a visitor first came from, remembered until they sign up, so each
 * new account can be credited to TikTok, an invite, the /rate page, etc. */
export const SOURCE_COOKIE = "sorza_src";
export const SOURCE_COOKIE_MAX_AGE = 30 * 24 * 60 * 60;

const REFERRERS: [RegExp, string][] = [
  [/(^|\.)tiktok\.com$/, "tiktok"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "youtube"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "x"],
  [/(^|\.)snapchat\.com$/, "snapchat"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)(bing\.com|duckduckgo\.com|search\.yahoo\.com|search\.brave\.com)$/, "search"],
  [/(^|\.)(chatgpt\.com|perplexity\.ai|claude\.ai|gemini\.google\.com)$/, "ai-search"],
];

const TAG = /^[a-z0-9_-]{1,32}$/;

/**
 * The first-touch source for this visit, or null when there's nothing to
 * record (an in-site navigation). An explicit `?src=` or `?utm_source=`
 * wins, then an invite `?ref=`, then the /rate page, then the referring
 * site; a store app with none of those is "app", a browser is "direct".
 */
export function firstTouchSource(visit: {
  search: string;
  pathname: string;
  referrer: string;
  ownHost: string;
  shell: "ios" | "android" | "web";
}): string | null {
  const params = new URLSearchParams(visit.search);
  const tag = (params.get("src") ?? params.get("utm_source") ?? "").trim().toLowerCase();
  if (TAG.test(tag)) return tag;
  if (params.get("ref")) return "invite";
  if (visit.pathname === "/rate" || visit.pathname.startsWith("/rate/")) return "rate";
  let host = "";
  try {
    host = visit.referrer ? new URL(visit.referrer).hostname.toLowerCase() : "";
  } catch {
    host = "";
  }
  if (host && host === visit.ownHost.toLowerCase()) return null;
  for (const [pattern, name] of REFERRERS) if (pattern.test(host)) return name;
  if (host) return `site:${host.replace(/^www\./, "").slice(0, 40)}`;
  return visit.shell === "web" ? "direct" : `app-${visit.shell}`;
}
