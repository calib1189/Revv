import Link from "next/link";
import { Suspense, cache } from "react";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listActiveBuildsByVehicleIds } from "@/lib/db/builds";
import { listBuildPartsForBuilds } from "@/lib/db/build-parts";
import { calculateBudgetSummary } from "@/lib/builds/budget";
import { VehicleBay } from "@/features/garage/vehicle-bay";
import { GarageStatPanel, type GarageStats } from "@/features/garage/garage-stat-panel";
import type { Vehicle } from "@/lib/db/vehicles";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { BrushIcon, PlusIcon, WheelIcon, StarIcon, GemIcon, WrenchIcon, StorefrontIcon, TrophyIcon } from "@/components/ui/icons";
import { GarageShowroom } from "@/features/garage/garage-showroom";
import { formatCompactNumber } from "@/lib/format/compact-number";
import { checkAndUnlockAchievements } from "@/lib/achievements/unlock";
import { AchievementUnlockToast } from "@/features/achievements/achievement-unlock-toast";
import { getWeeklyChallengeProgress } from "@/lib/challenges/progress";
import { WeeklyChallengesCard } from "@/features/challenges/weekly-challenges-card";
import { ChallengeCompleteToast } from "@/features/challenges/challenge-complete-toast";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getStoreItem } from "@/lib/store/catalog";
import { loadGaragePulse } from "@/lib/garage/load-pulse";
import { PulseLauncher } from "@/features/garage/pulse/pulse-launcher";

/** Garage is one panel of the swipeable tab pager now (tab-pager-shell.tsx)
 * — every panel is always mounted together, so a hard redirect() here
 * (this used to be the whole page) would hijack the ENTIRE pager the
 * moment a logged-out visitor scrolled to this panel from a public tab
 * like Marketplace, bouncing them off a page they didn't ask to leave.
 * Direct/bookmarked visits to exactly /garage are still fully protected
 * at the middleware level (middleware.ts's PROTECTED_EXACT) before this
 * ever renders — this inline prompt only ever shows for someone already
 * browsing the pager from another (public) tab while logged out. */
export async function GaragePageContent({
  eagerImages = true,
}: {
  /** False when Garage is a swipe-neighbor panel rather than the one
   * being opened, so its first car photo doesn't load ahead of it. */
  eagerImages?: boolean;
} = {}) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
        <h1 className="text-[2.125rem] font-bold leading-tight tracking-[-0.03em] sm:text-[2.75rem]">
          Garage
        </h1>
        <EmptyState
          card
          className="mt-6"
          title="Log in to see your garage"
          body="Track every mod, photo, and build on your own vehicles."
          action={
            <Link
              href="/login?next=/garage"
              className="pressable inline-flex h-11 items-center justify-center rounded-full bg-accent px-6 text-[0.9375rem] font-semibold text-accent-foreground"
            >
              Log in
            </Link>
          }
        />
      </div>
    );
  }

  const supabase = await createClient();

  // The cars, their builds and their parts depend on each other; nothing
  // else here does, so it all loads at once alongside them. (It used to
  // run as six rounds, one after another, on a panel that's mounted on
  // every tab.)
  const garagePromise = (async () => {
    const vehicles = await listVehiclesByOwner(supabase, user.id);
    const heroIds = vehicles
      .map((v) => v.hero_media_id)
      .filter((id): id is string => Boolean(id));
    const [heroMedia, activeBuildByVehicle] = await Promise.all([
      getMediaByIds(supabase, heroIds),
      listActiveBuildsByVehicleIds(supabase, vehicles.map((v) => v.id)),
    ]);

    // What this garage actually contains, read back from the parts
    // themselves rather than stored anywhere (CLAUDE.md invariant 3).
    // Best-effort like everything else on this page: the Garage panel is
    // mounted on every route via the tab pager, so a failure here must
    // not take down the whole app — it just costs the stat panel its
    // mod/spend figures.
    let modCount = 0;
    let investedCents = 0;
    try {
      const buildIds = [...activeBuildByVehicle.values()].map((b) => b.id);
      const parts = await listBuildPartsForBuilds(supabase, buildIds);
      modCount = parts.length;
      // Money actually put in: ordered and installed parts, the same
      // figure each car's budget card calls "Total invested". Planned
      // parts haven't been bought yet, so they don't count.
      investedCents = calculateBudgetSummary(parts, null).spentCents;
    } catch (err) {
      console.error("Garage parts aggregate failed:", err);
    }
    return { vehicles, heroMedia, activeBuildByVehicle, modCount, investedCents };
  })();

  // Nameplate Color is account-wide, bought/equipped from the central
  // Store (/store) — this just displays whatever's currently equipped.
  // Garage Backdrop, by contrast, lives on each vehicle row
  // (vehicles.equipped_backdrop, set from the Garage Editor at
  // /garage/customize) and VehicleBay reads it directly off the
  // vehicle it's given, so there's nothing to fetch for it here.
  // Best-effort: a not-yet-migrated equipped_* column shouldn't take
  // down the whole Garage panel (mounted on every route via the tab
  // pager, see the comment below).
  const profilePromise = getProfileByUserId(supabase, user.id).catch((err) => {
    console.error("Garage cosmetics fetch failed:", err);
    return null;
  });

  // Garage is the loop's own home screen — visited constantly, so it's
  // the natural place to lazily check for newly-earned achievements and
  // weekly challenge completions (see lib/achievements/unlock.ts and
  // lib/challenges/progress.ts) rather than needing a background job
  // for every possible trigger.
  //
  // Degrade gracefully if their migrations haven't been applied yet —
  // Garage is now mounted on every route via the tab pager (see
  // tab-order.ts), so an unhandled error here doesn't just break this
  // panel, it takes down every page for every logged-in user. Same
  // "missing table shouldn't take down the nav" reasoning header.tsx
  // already uses for messaging.
  //
  // It's the slowest thing on the screen (a few dozen queries, including a
  // full leaderboard re-rank), so it never holds the Garage up: the
  // toasts and the challenges card stream in after the rest is showing.
  const [garage, profile] = await Promise.all([garagePromise, profilePromise]);
  const { vehicles, heroMedia, activeBuildByVehicle, modCount, investedCents } = garage;
  const heroUrlById = new Map(
    heroMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );

  const bestScore = [...activeBuildByVehicle.values()].reduce<number | null>((best, b) => {
    const score = b.score;
    if (score == null) return best;
    return best == null || score > best ? score : best;
  }, null);
  // The car that holds that best score — its photo goes inside the
  // Best Build widget's rank ring.
  const bestVehicle =
    bestScore == null
      ? null
      : (vehicles.find((v) => activeBuildByVehicle.get(v.id)?.score === bestScore) ?? null);
  const bestHeroUrl = bestVehicle?.hero_media_id ? (heroUrlById.get(bestVehicle.hero_media_id) ?? null) : null;
  const bestName = bestVehicle ? bestVehicle.nickname || `${bestVehicle.make} ${bestVehicle.model}` : null;

  const nameColorItem = profile?.equipped_vehicle_name_color
    ? getStoreItem(profile.equipped_vehicle_name_color)
    : undefined;

  return (
    <GarageView
      cars={vehicles.map((vehicle) => ({
        vehicle,
        heroUrl: vehicle.hero_media_id ? (heroUrlById.get(vehicle.hero_media_id) ?? null) : null,
        score: activeBuildByVehicle.get(vehicle.id)?.score ?? null,
      }))}
      modCount={modCount}
      stats={{ vehicleCount: vehicles.length, modCount, investedCents, bestScore, bestHeroUrl, bestName }}
      eagerImages={eagerImages}
      nameColor={nameColorItem ? { value: nameColorItem.value, effectClassName: nameColorItem.effectClassName } : undefined}
      top={
        <Suspense fallback={null}>
          <ProgressToasts userId={user.id} />
        </Suspense>
      }
      pulse={
        vehicles.length > 0 ? (
          <Suspense fallback={<span aria-hidden className="block h-10 w-[5.25rem] rounded-full bg-foreground/[0.06]" />}>
            <GaragePulseSlot userId={user.id} />
          </Suspense>
        ) : null
      }
      bottom={
        <Suspense fallback={null}>
          <ChallengesCard userId={user.id} />
        </Suspense>
      }
    />
  );
}

/** The Garage as it looks, given what's in it: the server component above
 * loads the data, this lays it out (and the studio preview renders it with
 * sample cars). Every figure comes from props. */
export function GarageView({
  cars,
  modCount,
  stats,
  eagerImages = true,
  nameColor,
  top,
  pulse,
  bottom,
}: {
  cars: { vehicle: Vehicle; heroUrl: string | null; score: number | null }[];
  modCount: number;
  stats: GarageStats;
  eagerImages?: boolean;
  nameColor?: { value: string; effectClassName?: string };
  top?: ReactNode;
  pulse?: ReactNode;
  bottom?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-8 sm:px-6 sm:pt-12">
      {top}

      {/* Large title, a one-line summary of what's parked here, and a
          single primary action. Everything else lives in the shortcuts
          row under the showroom. */}
      <header className="animate-section-rise mb-5 flex items-end justify-between gap-4 px-1">
        <div className="min-w-0">
          <p className="micro-label text-muted">
            {cars.length === 0 ? (
              "Nothing parked yet"
            ) : (
              <>
                <span className="numeral">{cars.length}</span> {cars.length === 1 ? "car" : "cars"} ·{" "}
                <span className="numeral">{formatCompactNumber(modCount)}</span> {modCount === 1 ? "mod" : "mods"}
              </>
            )}
          </p>
          <h1 className="mt-1.5 text-[2.375rem] font-bold leading-none tracking-[-0.04em] sm:text-[3rem]">Garage</h1>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2.5">
          {pulse}
          <Link
            href="/garage/new"
            aria-label="Add vehicle"
            title="Add vehicle"
            className="pressable flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground"
          >
            <PlusIcon className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {cars.length === 0 ? (
        <GarageEmptyState />
      ) : (
        <>
          {/* The showroom: one car per page, swipe between them. Each
              card handles its own equipped backdrop. */}
          <section className="animate-section-rise mb-6" style={{ animationDelay: "40ms" }}>
            <GarageShowroom>
              {cars.map(({ vehicle, heroUrl, score }, index) => (
                <VehicleBay
                  key={vehicle.id}
                  vehicle={vehicle}
                  heroUrl={heroUrl}
                  ratingScore={score}
                  priority={eagerImages && index === 0}
                  nameColorValue={nameColor?.value}
                  nameColorEffectClassName={nameColor?.effectClassName}
                />
              ))}
            </GarageShowroom>
          </section>

          <nav
            aria-label="Garage shortcuts"
            className="animate-section-rise mb-10 grid grid-cols-4 gap-2"
            style={{ animationDelay: "90ms" }}
          >
            <QuickAction href="/garage/customize" label="Customize" icon={<BrushIcon />} />
            <QuickAction href="/tools/fitment" label="Fitment" icon={<WheelIcon />} />
            <QuickAction href="/leaderboard" label="Rankings" icon={<TrophyIcon />} />
            <QuickAction href="/store" label="Shop" icon={<StorefrontIcon />} />
          </nav>

          <section className="mb-10">
            <h2 className="mb-3 px-1 text-[1.375rem] font-bold tracking-[-0.02em]">Overview</h2>
            <GarageStatPanel stats={stats} />
          </section>
        </>
      )}

      {bottom}
    </div>
  );
}

/** The achievements and weekly-challenge check, once per request however
 * many parts of the Garage read it. Null when it fails (a missing
 * migration), so the Garage still shows. */
const loadProgress = cache(async (userId: string) => {
  const supabase = await createClient();
  return Promise.all([checkAndUnlockAchievements(supabase, userId), getWeeklyChallengeProgress(supabase, userId)]).catch(
    (err) => {
      console.error("Achievements/challenges check failed:", err);
      return null;
    },
  );
});

async function ProgressToasts({ userId }: { userId: string }) {
  const progress = await loadProgress(userId);
  if (!progress) return null;
  return (
    <>
      <AchievementUnlockToast achievements={progress[0]} />
      <ChallengeCompleteToast challenges={progress[1].newlyCompleted} />
    </>
  );
}

async function ChallengesCard({ userId }: { userId: string }) {
  const progress = await loadProgress(userId);
  if (!progress || progress[1].progress.length === 0) return null;
  return (
    <div className="animate-section-rise">
      <WeeklyChallengesCard progress={progress[1].progress} />
    </div>
  );
}

/** A round icon with its label underneath — the Wallet / Control Center
 * shortcut pattern. One quiet colour for all four: the red accent is
 * kept for the add button, the one primary action here. */
function QuickAction({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <Link href={href} className="pressable flex min-h-[44px] flex-col items-center gap-2">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-foreground/[0.07] text-foreground/90 [&>svg]:h-[22px] [&>svg]:w-[22px]">
        {icon}
      </span>
      <span className="text-[0.75rem] font-medium text-foreground/80">{label}</span>
    </Link>
  );
}

/** First-run garage: a portrait placeholder the shape of a real car card,
 * so the page already reads as a showroom waiting for its first car, and
 * the three things a garage does. */
function GarageEmptyState() {
  const steps = [
    { icon: <WrenchIcon />, tint: "#ff9f0a", title: "Log every mod", body: "Parts, prices, and install dates, as real data." },
    { icon: <StarIcon />, tint: "#ffd60a", title: "Get a build score", body: "AI rates the whole build from 0 to 100." },
    { icon: <GemIcon />, tint: "#bf5af2", title: "Climb the tiers", body: "Bronze to Cosmic, on the leaderboard." },
  ];
  return (
    <div className="animate-section-rise">
      <Link
        href="/garage/new"
        className="pressable flex aspect-[4/5] flex-col items-center justify-center gap-4 rounded-[28px] border-2 border-dashed border-foreground/15 bg-foreground/[0.03] px-8 text-center sm:aspect-[16/10]"
      >
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-accent-foreground elev-3">
          <PlusIcon className="h-9 w-9" />
        </span>
        <div>
          <p className="text-[1.625rem] font-bold tracking-[-0.025em]">Park your first car</p>
          <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-muted">
            Add a vehicle to start your garage.
          </p>
        </div>
      </Link>

      <ul className="mt-8 flex flex-col gap-5 px-1">
        {steps.map((step) => (
          <li key={step.title} className="flex items-start gap-4">
            <span
              className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[13px] [&>svg]:h-5 [&>svg]:w-5"
              style={{ background: `color-mix(in srgb, ${step.tint} 16%, transparent)`, color: step.tint }}
            >
              {step.icon}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-[1rem] font-semibold">{step.title}</p>
              <p className="mt-0.5 text-[0.875rem] text-muted">{step.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Garage Pulse's button and sheet, loaded on their own so the Garage
 * never waits on them (they stream in). Shows nothing if it can't load. */
async function GaragePulseSlot({ userId }: { userId: string }) {
  const supabase = await createClient();
  const data = await loadGaragePulse(supabase, userId).catch((err) => {
    console.error("Garage pulse failed:", err);
    return null;
  });
  if (!data) return null;
  return <PulseLauncher data={data} />;
}
