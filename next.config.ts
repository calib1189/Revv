import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Server Actions cap request bodies at 1MB by default — identifyVehicleAction
  // (garage/actions.ts) receives the raw photo as FormData directly, and
  // validateImageFile allows images up to 15MB, so any real phone photo
  // was getting rejected by Next.js itself before ever reaching that
  // action's code. This is almost certainly the actual, longstanding
  // cause of "couldn't identify that photo" for real (non-tiny) images.
  experimental: {
    serverActions: {
      bodySizeLimit: "20mb",
    },
    // Keep a page you've been on, or one preloaded for you (the feed's
    // dwell preload and the launch preload, lib/navigation/prefetch.ts),
    // for 10 minutes, so going back to it is instant the way it is in
    // TikTok or Instagram instead of a fresh server round trip. Any action
    // that revalidates clears both, so your own changes always show, and
    // screens that change on their own (notifications, messages, friends)
    // refresh themselves in the background on each visit (RefreshOnVisit).
    staleTimes: {
      dynamic: 600,
      static: 600,
    },
  },
  // The build-poster renderer (features/posters/poster-art.tsx) reads its
  // fonts and artwork from disk by name, which the tracer can't follow:
  // ship them with the routes that render posters.
  outputFileTracingIncludes: {
    "/api/webhooks/stripe": ["./src/features/posters/fonts/*", "./src/features/posters/assets/*"],
    "/api/posters/preview": ["./src/features/posters/fonts/*", "./src/features/posters/assets/*"],
  },
  // Apple reads this file (no extension) to see which sorza.net links
  // open the iPhone app; it has to come back as JSON.
  async headers() {
    return [
      {
        source: "/.well-known/apple-app-site-association",
        headers: [{ key: "Content-Type", value: "application/json" }],
      },
    ];
  },
  images: {
    // Next 16 defaults to only allowing quality=75 and silently coerces
    // any other value down to it — the login logo needs 100 to actually
    // apply instead of being quietly re-coerced back to 75.
    qualities: [75, 100],
    // Defaults to 60 seconds, which sounds harmless until you notice
    // every post/profile/vehicle photo is a random-UUID storage path
    // that's never overwritten in place (lib/storage/upload.ts) — the
    // content behind a given URL genuinely never changes. A 60-second
    // optimizer cache means Next re-fetches and re-processes the same
    // full-size original from Supabase Storage on essentially every
    // request once a minute, all day, for every image anyone views —
    // that's real Supabase egress spent re-downloading bytes that were
    // never going to be different. A year is safe specifically because
    // these URLs are immutable; it would not be safe for a URL whose
    // content can change without the URL changing.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      // Amazon product images, once real PA-API results start rendering
      // (get-product-search-provider.ts) — m.media-amazon.com is what
      // PA-API actually returns today; the ssl-images host is kept for
      // any older-format URL that might still show up.
      { protocol: "https", hostname: "m.media-amazon.com" },
      { protocol: "https", hostname: "images-na.ssl-images-amazon.com" },
    ],
  },
};

export default nextConfig;
