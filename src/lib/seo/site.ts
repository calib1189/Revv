import { SITE_URL } from "@/lib/site-url";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app-store";

/** The words people actually search for, leading with what SORZA does.
 * Used for the home page title and the default description. */
export const SITE_TITLE = "SORZA: Rate My Car with AI, Car Build Leaderboard";
export const SITE_DESCRIPTION =
  "Rate your car with AI. Add your build and its mods, get a score out of 100, and rank on the leaderboard against every other build. Free car app for iPhone and Android.";

export const SITE_KEYWORDS = [
  "rate my car",
  "car rating app",
  "AI car rating",
  "rate my build",
  "car build app",
  "car leaderboard",
  "car enthusiast app",
  "car social app",
  "car meets",
  "JDM",
  "car mods",
  "digital garage",
];

/** The site-wide share card (app/opengraph-image.tsx). A page that sets
 * its own openGraph replaces the inherited image, so it lists this one. */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "SORZA: rate your car with AI" };

/** A user's text ending in a full stop, so more can follow it. */
export function sentence(text: string): string {
  const t = text.trim();
  return /[.!?…]$/.test(t) ? t : `${t}.`;
}

/** Trimmed for a meta description: whitespace collapsed, cut at a word
 * boundary with an ellipsis so search results don't end mid-word. */
export function metaText(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** A profile's search snippet: who they are, what they drive, their best
 * real SORZA score. Nothing invented: missing facts are left out. The bio
 * isn't used: people write things there (an age, a school) that belong
 * on their page, not in a search engine's snippet. */
export function profileDescription(p: {
  username: string;
  displayName: string | null;
  carNames: string[];
  bestScore: number | null;
}): string {
  const who = p.displayName ? `${p.displayName} (@${p.username})` : `@${p.username}`;
  const shown = p.carNames.slice(0, 2).join(", ");
  const more = p.carNames.length > 2 ? ` and ${p.carNames.length - 2} more` : "";
  const cars = p.carNames.length > 0 ? ` Garage: ${shown}${more}.` : "";
  const score = p.bestScore != null ? ` Best build score: ${p.bestScore.toFixed(2)}.` : "";
  return metaText(`${who} on SORZA.${cars}${score}`);
}

/** A post's search snippet: its caption, else what it's of. */
export function postDescription(p: { caption: string | null; username: string | null; carName: string | null }): string {
  const by = p.username ? `@${p.username}` : "A SORZA member";
  if (p.caption?.trim()) return metaText(`${p.caption.trim()} (${by}${p.carName ? `, ${p.carName}` : ""} on SORZA)`);
  return metaText(`${by}${p.carName ? ` posted their ${p.carName}` : " posted"} on SORZA, the app that rates car builds with AI.`);
}

type JsonLd = Record<string, unknown>;

/** Who publishes SORZA and the site itself, for the home page. */
export function siteJsonLd(): JsonLd[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "SORZA",
      url: SITE_URL,
      logo: `${SITE_URL}/logo-mark.png`,
      sameAs: [APP_STORE_URL, PLAY_STORE_URL],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "SORZA",
      url: SITE_URL,
    },
    {
      "@context": "https://schema.org",
      "@type": "MobileApplication",
      name: "SORZA",
      operatingSystem: "iOS, Android",
      applicationCategory: "SocialNetworkingApplication",
      description: SITE_DESCRIPTION,
      url: SITE_URL,
      installUrl: [APP_STORE_URL, PLAY_STORE_URL],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ];
}

/** A question and its answer, shown on the page and marked up for search. */
export interface Faq {
  q: string;
  a: string;
}

export function faqJsonLd(faqs: Faq[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** A car meet as a search-engine event. */
export function meetupJsonLd(m: {
  id: string;
  title: string;
  description: string | null;
  locationName: string;
  startsAt: string;
  lat: number | null;
  lng: number | null;
}): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: m.title,
    description: m.description ? metaText(m.description, 300) : `${m.title}, a car meet on SORZA.`,
    startDate: m.startsAt,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    url: `${SITE_URL}/discover/${m.id}`,
    location: {
      "@type": "Place",
      name: m.locationName,
      address: m.locationName,
      ...(m.lat != null && m.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: m.lat, longitude: m.lng } } : {}),
    },
  };
}
