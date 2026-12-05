import { TabsShellContent } from "@/features/shell/tabs-shell-content";
import type { Metadata } from "next";
import { isVehicleCategory, VEHICLE_CATEGORY_LABELS } from "@/lib/vehicles/category";
import { DEFAULT_OG_IMAGE } from "@/lib/seo/site";
import { LEADERBOARD_SCOPES, type LeaderboardScope } from "@/features/leaderboard/leaderboard-page-content";

function isLeaderboardScope(value: string): value is LeaderboardScope {
  return (LEADERBOARD_SCOPES as readonly string[]).includes(value);
}

/** "Best JDM builds", "Best Muscle & Pony builds"...: each category's
 * board is its own search result. The general bucket ("Regular
 * Traffic") stays under the main board's title. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ category?: string }> }): Promise<Metadata> {
  const { category } = await searchParams;
  if (category && isVehicleCategory(category) && category !== "cars") {
    const label = VEHICLE_CATEGORY_LABELS[category];
    const title = `Best ${label} Builds: ${label} Leaderboard`;
    const description = `The top-rated ${label} builds on SORZA, every one scored out of 100 by AI. Rate your own and see where it ranks.`;
    return { title, description, alternates: { canonical: `/leaderboard?category=${category}` }, openGraph: { title, description, images: [DEFAULT_OG_IMAGE] } };
  }
  const title = "Car Build Leaderboard: Top Rated Builds";
  const description = "The best car builds on SORZA, ranked by AI score out of 100, from Bronze to Cosmic. Rate your car and climb the board.";
  return { title, description, alternates: { canonical: "/leaderboard" }, openGraph: { title, description, images: [DEFAULT_OG_IMAGE] } };
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; scope?: string }>;
}) {
  const { category: rawCategory, scope: rawScope } = await searchParams;
  const category = rawCategory && isVehicleCategory(rawCategory) ? rawCategory : null;
  const scope = rawScope && isLeaderboardScope(rawScope) ? rawScope : undefined;

  return (
    <TabsShellContent
      initialHref="/leaderboard"
      leaderboardCategory={category}
      leaderboardScope={scope}
    />
  );
}
