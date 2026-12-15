import Link from "next/link";
import { VehicleBay } from "@/features/garage/vehicle-bay";
import { ChevronRightIcon, GarageIcon } from "@/components/ui/icons";
import type { Vehicle } from "@/lib/db/vehicles";

export interface ProfileVehicleItem {
  vehicle: Vehicle;
  heroUrl: string | null;
  ratingScore: number | null;
}

/** The garage, right under the profile header: every car as a full
 * photograph with its score. One car fills the width; several become a
 * swipeable row where the next car peeks in from the edge. On wide
 * screens it's a two-up grid. */
export function ProfileGarage({
  vehicles,
  isOwnProfile,
  nameColorValue,
  nameColorEffectClassName,
}: {
  vehicles: ProfileVehicleItem[];
  isOwnProfile: boolean;
  /** The owner's equipped Nameplate Color, shown on every car's name. */
  nameColorValue?: string;
  nameColorEffectClassName?: string;
}) {
  if (vehicles.length === 0) {
    // A visitor sees nothing rather than an empty shelf; the owner gets
    // one quiet line pointing at where cars are added.
    if (!isOwnProfile) return null;
    return (
      <section aria-label="Garage" className="mt-9">
        <Link
          href="/garage"
          className="pressable flex min-h-14 items-center gap-3.5 rounded-[20px] bg-foreground/[0.05] px-4 py-3.5 transition-colors active:bg-foreground/[0.08]"
        >
          <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-foreground/[0.08] text-foreground">
            <GarageIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] font-semibold">Your garage is empty</span>
            <span className="block text-[0.8125rem] text-muted">Add a car and it shows up here with its score.</span>
          </span>
          <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted" />
        </Link>
      </section>
    );
  }

  const single = vehicles.length === 1;
  // The best-scoring car leads; unrated cars follow in their saved order.
  const ordered = [...vehicles].sort((a, b) => (b.ratingScore ?? -1) - (a.ratingScore ?? -1));

  return (
    <section aria-labelledby="profile-garage-title" className="mt-9">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="profile-garage-title" className="text-[1.25rem] font-bold tracking-[-0.02em]">
          Garage
        </h2>
        <span className="numeral text-[0.8125rem] text-muted">
          {vehicles.length} {vehicles.length === 1 ? "car" : "cars"}
        </span>
      </div>

      {single ? (
        <VehicleBay
          vehicle={ordered[0].vehicle}
          heroUrl={ordered[0].heroUrl}
          ratingScore={ordered[0].ratingScore}
          priority
          nameColorValue={nameColorValue}
          nameColorEffectClassName={nameColorEffectClassName}
        />
      ) : (
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:[&_a]:aspect-[4/5]!">
          {ordered.map(({ vehicle, heroUrl, ratingScore }, index) => (
            <li key={vehicle.id} className="w-[84%] flex-shrink-0 snap-start sm:w-auto">
              <VehicleBay
                vehicle={vehicle}
                heroUrl={heroUrl}
                ratingScore={ratingScore}
                priority={index === 0}
                nameColorValue={nameColorValue}
                nameColorEffectClassName={nameColorEffectClassName}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
