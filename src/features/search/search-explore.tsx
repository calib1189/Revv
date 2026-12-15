import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { listTopRatedBuilds } from "@/lib/db/builds";
import { composeLeaderboard } from "@/lib/leaderboard/compose-leaderboard";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { rankForScore, RANK_LABELS, RANK_TEXT_COLORS } from "@/lib/rating/rank";

const EXPLORE_COUNT = 12;

/** What Search shows before anything is typed: the best-rated builds on
 * SORZA, so the screen opens on cars to tap into instead of an empty
 * box. The top build leads as a large tile, the rest fill in around it,
 * Explore-style. Scores are the real SORZA ratings the leaderboard
 * shows. */
export async function SearchExplore() {
  const supabase = await createClient();
  const entries = await listTopRatedBuilds(supabase, EXPLORE_COUNT)
    .then((builds) => composeLeaderboard(supabase, builds))
    .catch(() => []);
  const withPhotos = entries.filter((e) => e.heroUrl);
  if (withPhotos.length === 0) return null;

  return (
    <section className="mt-7">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-[1.25rem] font-bold tracking-[-0.02em]">Top builds</h2>
        <Link href="/leaderboard" className="pressable -my-2 py-2 text-[0.875rem] font-medium text-muted">
          Leaderboard
        </Link>
      </div>
      <div className="-mx-4 grid grid-cols-3 gap-[3px] sm:mx-0 sm:overflow-hidden sm:rounded-[16px]">
        {withPhotos.map((entry, index) => {
          const lead = index === 0;
          const tier = rankForScore(entry.score);
          const TierIcon = RANK_MATERIAL_ICONS[tier];
          return (
            <Link
              key={entry.buildId}
              href={`/garage/${entry.vehicleId}`}
              className={`group relative overflow-hidden bg-surface ${lead ? "col-span-2 row-span-2" : "aspect-[3/4]"}`}
            >
              <Image
                src={entry.heroUrl!}
                alt={entry.vehicleTitle}
                fill
                sizes={lead ? "(max-width: 640px) 67vw, 340px" : "(max-width: 640px) 33vw, 170px"}
                priority={index < 3}
                className="object-cover transition-transform duration-200 ease-[var(--ease-ios)] group-active:scale-[1.03]"
              />
              <span
                className={`pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent ${
                  lead ? "px-3.5 pb-3 pt-16" : "px-2 pb-1.5 pt-8"
                }`}
              >
                <span className="flex items-center gap-1">
                  <TierIcon className={lead ? "h-5 w-5" : "h-3.5 w-3.5"} />
                  <span
                    className={`numeral font-bold leading-none text-white ${lead ? "text-[1.75rem] tracking-[-0.03em]" : "text-[0.9375rem]"}`}
                  >
                    {entry.score.toFixed(2)}
                  </span>
                </span>
                {lead && (
                  <span className="micro-label mt-1.5 block" style={{ color: RANK_TEXT_COLORS[tier] }}>
                    {RANK_LABELS[tier]}
                  </span>
                )}
                <span
                  className={`block truncate font-medium text-white/75 ${lead ? "mt-1 text-[0.8125rem]" : "mt-0.5 text-[0.6875rem]"}`}
                >
                  {lead ? `${entry.vehicleTitle} · @${entry.ownerUsername}` : `@${entry.ownerUsername}`}
                </span>
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
