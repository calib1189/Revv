import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-url";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import { listSitemapVehicles } from "@/lib/db/vehicles";
import { listSitemapPosts } from "@/lib/db/posts";
import { listSitemapProfiles } from "@/lib/db/profiles";
import { listSitemapMeetups } from "@/lib/db/meetups";
import { listSitemapCrews } from "@/lib/db/crews";
import { VEHICLE_CATEGORIES } from "@/lib/vehicles/category";

/** The public hubs: the home page, where to get the app, the boards,
 * meets, crews and the daily challenge. Sign-in pages aren't worth a
 * search result. */
const STATIC_ROUTES = [
  "",
  "/get",
  "/rate",
  "/leaderboard",
  "/discover",
  "/crews",
  "/daily",
  "/daily/results",
  "/battle",
  "/battle/results",
  "/sponsor",
  "/legal/terms",
  "/legal/privacy",
  "/legal/guidelines",
];

/**
 * Public build pages are the acquisition loop (people share their
 * /garage/[vehicleId] link to forums and IG — see CLAUDE.md's V3 note),
 * so they need to actually be in the sitemap to get indexed, not just be
 * reachable by direct link. Posts and profiles are public for the same
 * reason. A banned user's own content still works if linked directly
 * (is_banned only blocks new posts/comments, see 0055_user_bans.sql) but
 * isn't worth actively promoting in search results, so those are
 * filtered out here rather than at the RLS layer.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    ...STATIC_ROUTES.map((route) => ({ url: `${SITE_URL}${route}`, lastModified: new Date() })),
    // Each category's board ("Best JDM builds"); the general bucket is
    // the main board.
    ...VEHICLE_CATEGORIES.filter((c) => c !== "cars").map((c) => ({
      url: `${SITE_URL}/leaderboard?category=${c}`,
      lastModified: new Date(),
    })),
  ];

  if (!isSupabaseConfigured()) return staticEntries;

  const supabase = await createClient();
  const [vehicles, posts, profiles, meetups, crews] = await Promise.all([
    listSitemapVehicles(supabase),
    listSitemapPosts(supabase),
    listSitemapProfiles(supabase),
    listSitemapMeetups(supabase).catch(() => []),
    listSitemapCrews(supabase).catch(() => []),
  ]);

  const bannedIds = new Set(profiles.filter((p) => p.isBanned).map((p) => p.id));

  const vehicleEntries: MetadataRoute.Sitemap = vehicles
    .filter((v) => !bannedIds.has(v.ownerId))
    .map((v) => ({
      url: `${SITE_URL}/garage/${v.id}`,
      lastModified: new Date(v.createdAt),
    }));

  const postEntries: MetadataRoute.Sitemap = posts
    .filter((p) => !bannedIds.has(p.authorId))
    .map((p) => ({
      url: `${SITE_URL}/p/${p.id}`,
      lastModified: new Date(p.createdAt),
    }));

  const profileEntries: MetadataRoute.Sitemap = profiles
    .filter((p) => !p.isBanned)
    .map((p) => ({
      url: `${SITE_URL}/u/${p.username}`,
      lastModified: new Date(p.createdAt),
    }));

  const meetupEntries: MetadataRoute.Sitemap = meetups.map((m) => ({
    url: `${SITE_URL}/discover/${m.id}`,
    lastModified: new Date(m.createdAt),
  }));

  const crewEntries: MetadataRoute.Sitemap = crews.map((c) => ({
    url: `${SITE_URL}/crews/${c.id}`,
    lastModified: new Date(c.createdAt),
  }));

  return [...staticEntries, ...vehicleEntries, ...postEntries, ...profileEntries, ...meetupEntries, ...crewEntries];
}
