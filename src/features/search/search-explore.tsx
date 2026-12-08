import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listTopRatedBuilds } from "@/lib/db/builds";
import { composeLeaderboard } from "@/lib/leaderboard/compose-leaderboard";

const EXPLORE_COUNT = 12;

/** What Search shows before anything is typed: the best-rated builds on
 * SORZA, so the screen opens on cars to tap into instead of an empty
 * box. Scores are the real SORZA ratings the leaderboard shows. */
export async function SearchExplore() {
  const supabase = await createClient();
  const entries = await listTopRatedBuilds(supabase, EXPLORE_COUNT)
    .then((builds) => composeLeaderboard(supabase, builds))
    .catch(() => []);
  const withPhotos = entries.filter((e) => e.heroUrl);
  if (withPhotos.length === 0) return null;

  return (
    <section className="mt-6">
      <h2 className="mb-2.5 text-[0.8125rem] font-semibold text-muted">Top builds</h2>
      <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-[14px]">
        {withPhotos.map((entry, index) => (
          <Link
            key={entry.buildId}
            href={`/garage/${entry.vehicleId}`}
            className="pressable relative aspect-[3/4] overflow-hidden bg-surface"
          >
            <Image
              src={entry.heroUrl!}
              alt={entry.vehicleTitle}
              fill
              sizes="(max-width: 640px) 33vw, 170px"
              priority={index < 3}
              className="object-cover"
            />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2 pb-1.5 pt-8">
              <span className="numeral block text-[0.9375rem] font-bold leading-none text-white">
                {entry.score.toFixed(2)}
              </span>
              <span className="mt-0.5 block truncate text-[0.6875rem] font-medium text-white/75">
                @{entry.ownerUsername}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
