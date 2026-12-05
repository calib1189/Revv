import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";

/** Crawlers that gather pages and photos to train AI models. They bring
 * no visitors, and each crawl downloads the site's photos in bulk, which
 * is paid bandwidth on Vercel and Supabase. Search engines stay allowed:
 * shared build pages turning up in Google is how new people find SORZA.
 * So do the AI search and answer bots (OAI-SearchBot, ChatGPT-User,
 * PerplexityBot, Perplexity-User, Claude-SearchBot, Claude-User): they
 * fetch pages to answer someone's question and link back, which is how
 * SORZA shows up when people ask an assistant for a car rating app.
 * They fall under the "*" rules below, so photos and APIs stay off
 * limits to them too. */
const AI_CRAWLERS = [
  "GPTBot",
  "ClaudeBot",
  "anthropic-ai",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "meta-externalagent",
  "meta-externalfetcher",
  "FacebookBot",
  "Google-Extended",
  "Applebot-Extended",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "Omgili",
  "cohere-ai",
  "YouBot",
  "Timpibot",
  "PetalBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: AI_CRAWLERS, disallow: "/" },
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/settings",
          "/messages",
          "/notifications",
          "/saved",
          "/friends",
          "/feed/new",
          // Resized photos, the video editor's 32MB engine, page videos
          // and API routes: nothing a search result needs, and the
          // heaviest things to hand a crawler.
          "/_next/image",
          "/ffmpeg/",
          "/video/",
          "/api/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
