"use client";

import { useState } from "react";
import { PostThumbnailGrid, type PostThumbnail } from "@/features/profile/post-thumbnail-grid";
import { VehicleBay } from "@/features/garage/vehicle-bay";
import { AchievementsGrid } from "@/features/achievements/achievements-grid";
import { AchievementShowcaseEditor } from "@/features/achievements/achievement-showcase-editor";
import { BookmarkIcon, GarageIcon, GridIcon, HeartIcon, TrophyIcon } from "@/components/ui/icons";
import { EmptyState } from "@/components/ui/empty-state";
import type { Vehicle } from "@/lib/db/vehicles";

export interface ProfileVehicleItem {
  vehicle: Vehicle;
  heroUrl: string | null;
  ratingScore: number | null;
}

type Tab = "posts" | "garage" | "achievements" | "saved" | "liked";

interface TabDef {
  key: Tab;
  label: string;
  icon: (active: boolean) => React.ReactNode;
}

const ICON = "h-[1.375rem] w-[1.375rem]";

const EmptyTab = EmptyState;

export function ProfileTabs({
  posts,
  vehicles,
  unlockedAtById,
  claimedAtById,
  showcasedAchievementIds,
  savedPosts,
  likedPosts,
  isOwnProfile,
  vehicleNameColorValue,
  vehicleNameColorEffectClassName,
}: {
  posts: PostThumbnail[];
  vehicles: ProfileVehicleItem[];
  unlockedAtById: Map<string, string>;
  /** Only passed for the owner's own profile — see achievements-grid.tsx. */
  claimedAtById?: Map<string, string>;
  showcasedAchievementIds: string[];
  savedPosts?: PostThumbnail[];
  likedPosts?: PostThumbnail[];
  isOwnProfile: boolean;
  /** This profile's equipped Garage Shop Nameplate Color, if any — same
   * cosmetic shown on the owner's own /garage, applied here too so a
   * visitor sees it on the public Garage tab, not just the owner. */
  vehicleNameColorValue?: string;
  vehicleNameColorEffectClassName?: string;
}) {
  const [tab, setTab] = useState<Tab>("posts");

  const tabs: TabDef[] = [
    { key: "posts", label: "Posts", icon: () => <GridIcon className={ICON} /> },
    { key: "garage", label: "Garage", icon: () => <GarageIcon className={ICON} /> },
    { key: "achievements", label: "Awards", icon: () => <TrophyIcon className={ICON} /> },
    ...(isOwnProfile
      ? ([
          { key: "saved", label: "Saved", icon: (active) => <BookmarkIcon filled={active} className={ICON} /> },
          { key: "liked", label: "Liked", icon: (active) => <HeartIcon filled={active} className={ICON} /> },
        ] as TabDef[])
      : []),
  ];
  const activeIndex = Math.max(0, tabs.findIndex((t) => t.key === tab));
  // Photo grids run edge to edge under the tabs, like Instagram's; the
  // Garage and Awards tabs and the empty states keep the page margins.
  const isGrid = tab === "posts" || tab === "saved" || tab === "liked";
  const hasPosts =
    (tab === "posts" && posts.length > 0) ||
    (tab === "saved" && (savedPosts?.length ?? 0) > 0) ||
    (tab === "liked" && (likedPosts?.length ?? 0) > 0);

  return (
    <div className="mt-8">
      {/* Instagram's profile tabs: icons only, one underline that
          slides to the open tab, a hairline under the row. Full bleed on
          a phone so the hairline runs edge to edge. */}
      <div role="tablist" aria-label="Profile sections" className="relative -mx-4 flex border-b border-border sm:mx-0">
        {tabs.map((t) => {
          const active = t.key === tab;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={t.label}
              onClick={() => setTab(t.key)}
              className={`flex h-12 flex-1 items-center justify-center transition-colors duration-200 active:opacity-60 ${
                active ? "text-foreground" : "text-muted"
              }`}
            >
              {t.icon(active)}
            </button>
          );
        })}
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-px left-0 h-[2px] bg-foreground transition-transform duration-300 ease-[var(--ease-ios)]"
          style={{ width: `${100 / tabs.length}%`, transform: `translateX(${activeIndex * 100}%)` }}
        />
      </div>

      {/* Remounted per tab (key={tab}) purely for the fade-in — a tab
          switch should feel like new content settling in, not an
          instant, jarring swap. */}
      <div
        key={tab}
        className={`animate-tab-content-in ${isGrid && hasPosts ? "-mx-4 mt-0.5 overflow-hidden sm:mx-0 sm:rounded-b-[14px]" : "mt-5"}`}
      >
        {tab === "posts" &&
          (posts.length === 0 ? (
            <EmptyTab
              title="No posts yet"
              body={isOwnProfile ? "Share a photo of your ride to start your feed." : "Nothing shared here yet."}
            />
          ) : (
            <PostThumbnailGrid posts={posts} />
          ))}

        {tab === "garage" &&
          (vehicles.length === 0 ? (
            <EmptyTab
              title="No vehicles yet"
              body={isOwnProfile ? "Add a car to your garage and it shows up here." : "No cars in this garage yet."}
            />
          ) : (
            <div className="flex flex-col gap-6">
              {vehicles.map(({ vehicle, heroUrl, ratingScore }) => (
                <VehicleBay
                  key={vehicle.id}
                  vehicle={vehicle}
                  heroUrl={heroUrl}
                  ratingScore={ratingScore}
                  nameColorValue={vehicleNameColorValue}
                  nameColorEffectClassName={vehicleNameColorEffectClassName}
                />
              ))}
            </div>
          ))}

        {tab === "achievements" && (
          <div className="flex flex-col gap-4">
            {isOwnProfile && (
              <AchievementShowcaseEditor
                initialShowcasedIds={showcasedAchievementIds}
                unlockedAtById={unlockedAtById}
              />
            )}
            <AchievementsGrid unlockedAtById={unlockedAtById} claimedAtById={claimedAtById} />
          </div>
        )}

        {tab === "saved" &&
          isOwnProfile &&
          ((savedPosts?.length ?? 0) === 0 ? (
            <EmptyTab title="Nothing saved" body="Posts you save will show up here." />
          ) : (
            <PostThumbnailGrid posts={savedPosts!} />
          ))}

        {tab === "liked" &&
          isOwnProfile &&
          ((likedPosts?.length ?? 0) === 0 ? (
            <EmptyTab title="No likes yet" body="Posts you like will show up here." />
          ) : (
            <PostThumbnailGrid posts={likedPosts!} />
          ))}
      </div>
    </div>
  );
}
