import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUsername } from "@/lib/db/profiles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { listActiveBuildsByVehicleIds } from "@/lib/db/builds";
import { RANK_LABELS, RANK_TEXT_COLORS, rankForScore } from "@/lib/rating/rank";
import { RANK_MATERIAL_ICONS } from "@/features/garage/rank-material-icons";
import { formatScore } from "@/lib/rating/share-text";
import { Avatar } from "@/features/feed/avatar";
import { RememberInviter } from "@/features/invites/remember-inviter";
import { MediaImg } from "@/components/ui/media-img";
import { buttonClassName } from "@/components/ui/button";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const name = decodeURIComponent(username).toLowerCase();
  return {
    title: `@${name} invited you to SORZA`,
    description: "Log your build, get it rated by AI, and see where it ranks.",
    robots: { index: false },
  };
}

/** Where an invite link lands: whose invite it is, their car, and the
 * way in. Remembers the inviter so the welcome screen can credit them. */
export default async function JoinPage({ params }: Props) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw).toLowerCase();
  const supabase = await createClient();
  const [inviter, viewer] = await Promise.all([
    getProfileByUsername(supabase, username).catch(() => null),
    getCurrentUser(),
  ]);
  if (!inviter || inviter.is_banned) notFound();

  // Their best-rated car, to show what SORZA does at a glance.
  const vehicles = await listVehiclesByOwner(supabase, inviter.id).catch(() => []);
  const builds = await listActiveBuildsByVehicleIds(
    supabase,
    vehicles.map((v) => v.id),
  ).catch(() => new Map());
  const rated = vehicles
    .map((v) => ({ vehicle: v, score: builds.get(v.id)?.score ?? null }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  const featured = rated.find((r) => r.vehicle.hero_media_id) ?? rated[0] ?? null;

  const media = await getMediaByIds(
    supabase,
    [inviter.avatar_media_id, featured?.vehicle.hero_media_id].filter((id): id is string => Boolean(id)),
  ).catch(() => []);
  const urlFor = (id: string | null | undefined) => {
    const m = id ? media.find((x) => x.id === id) : null;
    return m ? publicMediaUrl(supabase, m.storage_path) : null;
  };
  const avatarUrl = urlFor(inviter.avatar_media_id);
  const carUrl = urlFor(featured?.vehicle.hero_media_id);
  const carName = featured
    ? [featured.vehicle.year, featured.vehicle.make, featured.vehicle.model].filter(Boolean).join(" ")
    : null;
  const isSelf = viewer?.id === inviter.id;

  const tier = featured?.score != null ? rankForScore(featured.score) : null;
  const TierIcon = tier ? RANK_MATERIAL_ICONS[tier] : null;
  const cta = "h-12 w-full text-[1rem] font-semibold";

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col pb-12 sm:pt-10">
      {!viewer && <RememberInviter username={inviter.username} />}

      {/* Their car, big: the photo is the pitch. It fades into the page
          where the invite text begins, no card around it. */}
      {carUrl ? (
        <div className="animate-section-rise relative aspect-[4/5] max-h-[60dvh] w-full overflow-hidden bg-surface sm:rounded-[28px]">
          <MediaImg src={carUrl} sizes="(max-width: 640px) 100vw, 448px" className="h-full w-full object-cover" loading="eager" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-background via-background/60 to-transparent" />
          {tier && TierIcon && featured?.score != null && (
            <span className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-black/55 py-1.5 pl-2 pr-3 text-white backdrop-blur-md">
              <TierIcon className="h-[18px] w-[18px]" />
              <span className="numeral text-[0.9375rem] leading-none">{formatScore(featured.score)}</span>
              <span className="micro-label" style={{ color: RANK_TEXT_COLORS[tier] }}>
                {RANK_LABELS[tier]}
              </span>
            </span>
          )}
        </div>
      ) : (
        <div className="flex justify-center pt-14">
          <Image src="/logo-full-v2.png" alt="SORZA" width={120} height={120} quality={100} priority />
        </div>
      )}

      <div className={`relative flex flex-col items-center px-6 text-center ${carUrl ? "-mt-12" : "mt-8"}`}>
        <Avatar
          username={inviter.username}
          avatarUrl={avatarUrl}
          className="h-[72px] w-[72px] text-2xl ring-4 ring-background"
        />
        <h1 className="mt-4 text-balance text-[1.75rem] font-bold leading-[1.1] tracking-[-0.03em]">
          @{inviter.username} invited you to SORZA
        </h1>
        <p className="mt-3 max-w-xs text-[0.9375rem] leading-snug text-muted">
          {carName ? `That's their ${carName}. Log your own build, ` : "Log your build, "}
          get it rated out of 100 by AI and see where it ranks.
        </p>

        {isSelf ? (
          <>
            <p className="mt-8 text-[0.875rem] text-muted">This is your invite link.</p>
            <Link href="/invite" className={buttonClassName("primary", `mt-3 ${cta}`)}>
              See your invites
            </Link>
          </>
        ) : viewer ? (
          <Link href={`/u/${inviter.username}`} className={buttonClassName("primary", `mt-8 ${cta}`)}>
            See @{inviter.username}&apos;s profile
          </Link>
        ) : (
          <>
            <Link href="/signup" className={buttonClassName("primary", `mt-8 ${cta}`)}>
              Create your account
            </Link>
            <Link href="/get" className={buttonClassName("secondary", `mt-3 ${cta}`)}>
              Get the iPhone app
            </Link>
            <p className="mt-5 max-w-xs text-[0.8125rem] leading-snug text-muted">
              Signing up in the app? Enter <span className="font-semibold text-foreground">@{inviter.username}</span>{" "}
              when it asks who invited you.
            </p>
            <p className="mt-6 text-[0.875rem] text-muted">
              Already on SORZA?{" "}
              <Link href="/login" className="-my-3 inline-block py-3 font-semibold text-accent">
                Log in
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
