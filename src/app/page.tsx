import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { createClient } from "@/lib/supabase/server";
import { listTopRatedBuilds } from "@/lib/db/builds";
import { listMainBoardVehicleIds } from "@/lib/db/vehicles";
import { composeLeaderboard, type LeaderboardEntry } from "@/lib/leaderboard/compose-leaderboard";
import { LeaderboardRow } from "@/features/leaderboard/leaderboard-row";
import { LeaderboardHeroCard } from "@/features/leaderboard/leaderboard-hero-card";
import { TierLadder } from "@/features/leaderboard/tier-ladder";
import { GetAppActions } from "@/features/landing/get-app-actions";
import { Button } from "@/components/ui/button";
import { SupabaseNotConfigured } from "@/components/ui/supabase-not-configured";
import { JsonLd } from "@/components/seo/json-ld";
import { faqJsonLd, siteJsonLd, SITE_TITLE, type Faq } from "@/lib/seo/site";
import { RERATE_POINTS } from "@/lib/rating/rerate";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  alternates: { canonical: "/" },
};

/** The questions people search before trying a car-rating app, answered
 * on the page (and marked up so search can show them). Every answer is
 * how SORZA actually works today. */
const FAQS: Faq[] = [
  {
    q: "How do I rate my car?",
    a: "Download SORZA, add your car with a few photos and its mods, and tap Rate. SORZA's AI looks at your photos and your parts list and scores the whole build out of 100.",
  },
  {
    q: "How does SORZA score a build?",
    a: "Every build gets an overall score from 0 to 100 plus five subscores: Appearance, Performance, Wheels & Fitment, Interior and Modifications. You also see what earned the score and what's holding it back.",
  },
  {
    q: "Is SORZA free?",
    a: `Yes. SORZA is free on the App Store and Google Play, and your first rating is free. Re-rating a car costs ${RERATE_POINTS} SORZA Coins, which you earn in the app or can buy.`,
  },
  {
    q: "How does the leaderboard work?",
    a: "Once SORZA approves your car, its score ranks it against every other build, overall and in its own category: JDM, Muscle & Pony, Euro, Supercars, Trucks & Off-road, Classics, bikes and more. Ten tiers run from Bronze to Cosmic.",
  },
  {
    q: "What else can I do on SORZA?",
    a: "Post photos and videos of your build, enter the Sorza Daily challenge, go head to head in build battles, start or join a crew, and find car meets near you.",
  },
  {
    q: "Can I rate a truck or a motorcycle?",
    a: "Yes. Trucks, off-road rigs, ATVs, UTVs, street bikes and cruisers are all rated and ranked in their own categories.",
  },
];

const STEPS = [
  {
    title: "Build your garage",
    body: "Add your ride and log every mod as real data — parts, prices, install dates — not just a caption.",
  },
  {
    title: "Get rated by AI",
    body: "A vision model reads your photos and your parts list, then scores the whole build 0–100.",
  },
  {
    title: "Climb the board",
    body: "Once SORZA approves your ride, its score ranks it against every other build on SORZA.",
  },
];

/** The real top 5 — never placeholder rows (CLAUDE.md: never present
 * mock output as real). Gated by the same ownership-verification check
 * the real /leaderboard page uses (leaderboard-page-content.tsx): a
 * build that isn't eligible there shouldn't get a podium spot here
 * either, or a visitor who clicks through to "See the full leaderboard"
 * would find the #1 build they just saw is nowhere on the real page.
 * Best-effort: an empty result just means the preview doesn't render,
 * never a broken landing page. */
async function getTopEntries(): Promise<LeaderboardEntry[]> {
  try {
    const supabase = await createClient();
    const verifiedVehicleIds = await listMainBoardVehicleIds(supabase);
    const builds = await listTopRatedBuilds(supabase, 5, verifiedVehicleIds);
    return composeLeaderboard(supabase, builds);
  } catch (err) {
    console.error("Landing page leaderboard fetch failed:", err);
    return [];
  }
}

export default async function LandingPage() {
  const configured = isSupabaseConfigured();
  if (configured) {
    const user = await getCurrentUser();
    if (user) redirect("/feed");
  }

  const topEntries = configured ? await getTopEntries() : [];

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd data={[...siteJsonLd(), faqJsonLd(FAQS)]} />
      {/* svh, not vh: on iOS the URL bar makes vh taller than what's
          actually on screen, so a vh-sized hero pushes its own content
          under the fold on the exact devices this app is built for. */}
      <section className="relative flex min-h-[88svh] flex-col justify-end overflow-hidden">
        <video
          className="absolute inset-0 h-full w-full object-cover"
          src="/video/auth-bg.mp4"
          autoPlay
          muted
          loop
          playsInline
        />
        {/* One bottom-weighted scrim instead of three stacked flat
            overlays. The old stack sat at ~75-90% opacity over the whole
            frame, which turned real footage into grey mud — and ended on
            a hard horizontal seam where the hero met the section below.
            Landing on solid --background at the bottom makes that seam
            disappear, while the top stays clear enough to actually read
            as video. */}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-background/20" />

        <div className="relative mx-auto w-full max-w-3xl px-6 pb-16 sm:pb-24">
          <p className="micro-label mb-4 text-accent">The AI car rating app</p>
          <h1 className="max-w-2xl text-balance text-[2.75rem] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-7xl">
            Don&apos;t just post your build. Prove it.
          </h1>
          <p className="mt-5 max-w-md text-balance text-lg leading-relaxed text-foreground/75">
            Log every mod as real build data, get an AI-rated score, and climb the
            board against every other build on SORZA.
          </p>

          <div className="mt-8">
            <GetAppActions />
          </div>
        </div>
      </section>

      {topEntries.length > 0 && (
        <section className="mx-auto w-full max-w-2xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="micro-label mb-3 text-accent">Live board</p>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">
            Compete for the top spot
          </h2>
          <p className="mt-3 max-w-md text-muted">
            Every build gets scored 0–100 by AI. Climb the ranks against everyone
            else on SORZA.
          </p>

          <div className="mt-8 flex flex-col gap-4">
            <LeaderboardHeroCard entry={topEntries[0]} priority={false} />
            {topEntries.length > 1 && (
              <div className="glass-raised elev-1 overflow-hidden rounded-[22px] [&>*+*]:before:absolute [&>*+*]:before:left-[6.875rem] [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-border [&>*+*]:before:content-['']">
                {topEntries.slice(1).map((entry, i) => (
                  <LeaderboardRow key={entry.buildId} rank={i + 2} entry={entry} showCategory showTier />
                ))}
              </div>
            )}
          </div>

          <div className="mt-8">
            <Link href="/leaderboard">
              <Button variant="secondary" className="px-5 py-2.5">
                See the full leaderboard
              </Button>
            </Link>
          </div>
        </section>
      )}

      <section className="border-t border-white/[0.06] px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <p className="micro-label mb-3 text-accent">How it works</p>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">
            Three steps from stock to ranked
          </h2>

          <ol className="mt-10 flex flex-col gap-8">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-5">
                <span className="numeral flex-shrink-0 text-lg text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-1.5 text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-white/[0.06] px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <p className="micro-label mb-3 text-accent">Progression</p>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">
            Ten tiers. Bronze to Cosmic.
          </h2>
          <p className="mt-3 max-w-md text-muted">
            Your tier follows your build everywhere on SORZA — the ring around your
            photos, your profile, your spot on the board.
          </p>

          <div className="mt-10">
            <TierLadder />
          </div>
        </div>
      </section>

      <section className="border-t border-white/[0.06] px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <p className="micro-label mb-3 text-accent">Questions</p>
          <h2 className="text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-4xl">Rate your car with SORZA</h2>
          <div className="mt-8 flex flex-col">
            {FAQS.map((f) => (
              <details key={f.q} className="group border-b border-white/[0.06] py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[1.0625rem] font-semibold [&::-webkit-details-marker]:hidden">
                  <h3 className="min-w-0">{f.q}</h3>
                  <span aria-hidden className="flex-shrink-0 text-xl leading-none text-muted transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2.5 max-w-xl leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/[0.06] px-4 py-20 sm:px-6 sm:py-28">
        <div className="mx-auto w-full max-w-2xl">
          <h2 className="max-w-lg text-balance text-3xl font-semibold leading-tight tracking-[-0.02em] sm:text-5xl">
            Your build deserves a real score.
          </h2>
          <div className="mt-8">
            <GetAppActions showLogin={false} />
          </div>
        </div>
      </section>

      {!configured && (
        <div className="mx-auto w-full max-w-sm px-6 pb-16">
          <SupabaseNotConfigured />
        </div>
      )}
    </div>
  );
}
