import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import Image from "next/image";
import { LeaderboardRunnerUpCard } from "@/features/leaderboard/leaderboard-hero-card";
import { TierSwatch } from "@/features/garage/tier-swatch";
import { RANK_TIERS, RANK_LABELS, rankForScore, rankRangeLabel, tierColorVar, RANK_TEXT_COLORS } from "@/lib/rating/rank";
import { GetAppActions } from "@/features/landing/get-app-actions";
import { getTopEntries } from "@/features/landing/top-entries";
import { buttonClassName } from "@/components/ui/button";
import { SupabaseNotConfigured } from "@/components/ui/supabase-not-configured";
import { JsonLd } from "@/components/seo/json-ld";
import { faqJsonLd, siteJsonLd, SITE_TITLE, type Faq } from "@/lib/seo/site";
import { RERATE_POINTS } from "@/lib/rating/rerate";
import type { Metadata } from "next";
import type { ReactNode } from "react";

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

/** A section's small label + headline, the same anatomy in every block
 * below the hero. The label is quiet: the hero's own label is the only
 * red one, so the accent stays on the actions. */
function SectionHead({ label, title, children }: { label: string; title: string; children?: ReactNode }) {
  return (
    <>
      <p className="micro-label mb-3 text-muted">{label}</p>
      <h2 className="text-balance text-[2rem] font-semibold leading-[1.08] tracking-[-0.025em] sm:text-[2.75rem]">
        {title}
      </h2>
      {children && <p className="mt-3 max-w-md text-[1.0625rem] leading-relaxed text-muted">{children}</p>}
    </>
  );
}

export default async function LandingPage() {
  const configured = isSupabaseConfigured();
  if (configured) {
    const user = await getCurrentUser();
    if (user) redirect("/feed");
  }

  const topEntries = configured ? await getTopEntries() : [];
  // The page's photography is the real board: the No. 1 build is the
  // hero, a different top-five car closes the page. Nothing staged, and
  // when the board can't be read the hero falls back to the video.
  const heroEntry = topEntries.find((e) => e.heroUrl) ?? null;
  const closingEntry = topEntries.find((e) => e.heroUrl && e !== heroEntry) ?? null;
  const heroTier = heroEntry ? rankForScore(heroEntry.score) : null;

  return (
    <div className="flex flex-1 flex-col">
      <JsonLd data={[...siteJsonLd(), faqJsonLd(FAQS)]} />
      {/* svh, not vh: on iOS the URL bar makes vh taller than what's
          actually on screen, so a vh-sized hero pushes its own content
          under the fold on the exact devices this app is built for. */}
      {/* On a phone the photograph gets its own band, so the car is
          never buried under the headline; the type then rises over the
          band's faded bottom edge. From sm up it's one full-bleed frame
          with the type laid over it. */}
      <section className="relative flex flex-col overflow-hidden sm:min-h-[88svh] sm:justify-end">
        <div className="relative h-[54svh] min-h-[320px] bg-neutral-950 sm:absolute sm:inset-0 sm:h-auto">
          {heroEntry?.heroUrl ? (
            <Image
              src={heroEntry.heroUrl}
              alt=""
              fill
              loading="eager"
              fetchPriority="high"
              sizes="100vw"
              className="object-cover"
            />
          ) : (
            <video
              className="auth-video absolute inset-0 h-full w-full object-cover"
              src="/video/auth-bg.mp4"
              autoPlay
              muted
              loop
              playsInline
            />
          )}
          {/* Clear through the middle so the car reads as a photograph,
              then a fall into the page colour where the type begins: no
              seam where the hero meets the page. */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 via-[35%] to-transparent to-[70%] sm:hidden" />
          {/* Wider screens: the type sits on the left, so the shade comes
              from the left and the car keeps the right of the frame. */}
          <div className="absolute inset-0 hidden bg-gradient-to-r from-background/90 via-background/55 via-[45%] to-transparent sm:block" />
          <div className="absolute inset-0 hidden bg-gradient-to-t from-background via-transparent via-[35%] to-transparent sm:block" />
          <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />

          {heroEntry && heroTier && (
            <Link
              href={`/garage/${heroEntry.vehicleId}`}
              className="pressable absolute left-5 top-4 flex max-w-[calc(100%-2.5rem)] flex-col sm:left-auto sm:right-6 sm:top-6 sm:items-end"
            >
              <span className="micro-label text-white/75">No. 1 on SORZA right now</span>
              <span className="mt-1 flex min-w-0 max-w-full items-baseline gap-2 text-white">
                <span className="truncate text-[0.9375rem] font-semibold">{heroEntry.vehicleTitle}</span>
                <span className="numeral flex-shrink-0 text-[0.9375rem]" style={{ color: RANK_TEXT_COLORS[heroTier] }}>
                  {heroEntry.score.toFixed(2)}
                </span>
              </span>
            </Link>
          )}
        </div>

        <div className="relative mx-auto -mt-20 w-full max-w-3xl px-5 pb-14 sm:mt-0 sm:px-8 sm:pb-24 lg:max-w-6xl">
          <p className="micro-label mb-4 text-accent">The AI car rating app</p>
          <h1 className="max-w-2xl text-balance text-[3rem] font-bold leading-[0.98] tracking-[-0.04em] sm:text-[5.5rem]">
            Don&apos;t just post your build. Prove it.
          </h1>
          <p className="mt-5 max-w-md text-pretty text-[1.0625rem] leading-relaxed text-foreground/75 sm:text-lg">
            Log every mod as real build data, get an AI-rated score, and climb the
            board against every other build on SORZA.
          </p>

          <div className="mt-8">
            <GetAppActions />
          </div>
        </div>
      </section>

      {topEntries.length > 0 && (
        <section className="py-16 sm:py-24">
          <div className="mx-auto w-full max-w-2xl px-5 sm:px-6">
            <SectionHead label="Live board" title="Compete for the top spot">
              Every build gets scored 0–100 by AI. Climb the ranks against everyone
              else on SORZA.
            </SectionHead>
          </div>

          {/* The real top five as a swipeable strip of photographs, the
              same cards the leaderboard itself uses. */}
          <ol className="no-scrollbar mx-auto mt-8 flex w-full max-w-2xl snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 sm:scroll-px-6 sm:px-6">
            {topEntries.map((entry, i) => (
              <li key={entry.buildId} className="w-[62%] max-w-[250px] flex-shrink-0 snap-start sm:w-[220px]">
                <LeaderboardRunnerUpCard rank={i + 1} entry={entry} />
              </li>
            ))}
          </ol>

          <div className="mx-auto mt-8 w-full max-w-2xl px-5 sm:px-6">
            <Link href="/leaderboard" className={buttonClassName("secondary", "h-11 px-5 font-semibold")}>
              See the full leaderboard
            </Link>
          </div>
        </section>
      )}

      <section className="border-t border-border/60 px-5 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <SectionHead label="How it works" title="Three steps from stock to ranked" />

          <ol className="mt-10 flex flex-col">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-5 border-t border-border/60 py-6 first:border-t-0 first:pt-0">
                <span className="numeral w-10 flex-shrink-0 text-[1.75rem] leading-none text-muted/70">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <h3 className="text-[1.1875rem] font-semibold tracking-[-0.015em]">{step.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-border/60 px-5 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <SectionHead label="Progression" title="Ten tiers. Bronze to Cosmic.">
            Your tier follows your build everywhere on SORZA — the ring around your
            photos, your profile, your spot on the board.
          </SectionHead>

          {/* Two columns, Cosmic first: the whole ladder on one screen
              instead of ten full-width rows. */}
          <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-5 sm:gap-y-8">
            {RANK_TIERS.map(({ tier }) => (
              <li key={tier} className="flex items-center gap-3 sm:flex-col sm:items-start">
                <TierSwatch tier={tier} className="h-10 w-10 flex-shrink-0 sm:h-12 sm:w-12" />
                <div className="min-w-0">
                  <p className="text-[0.9375rem] font-semibold leading-tight" style={{ color: tierColorVar(tier) }}>
                    {RANK_LABELS[tier]}
                  </p>
                  <p className="numeral mt-0.5 text-[0.8125rem] font-medium text-muted">{rankRangeLabel(tier)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-border/60 px-5 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto w-full max-w-2xl">
          <SectionHead label="Questions" title="Rate your car with SORZA" />
          <div className="mt-8 flex flex-col border-t border-border/60">
            {FAQS.map((f) => (
              <details key={f.q} className="group border-b border-border/60">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.0625rem] font-semibold [&::-webkit-details-marker]:hidden">
                  <h3 className="min-w-0">{f.q}</h3>
                  <span aria-hidden className="flex-shrink-0 text-xl leading-none text-muted transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="-mt-1 max-w-xl pb-5 leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="relative flex min-h-[78svh] flex-col justify-end overflow-hidden">
        {closingEntry?.heroUrl && (
          <>
            <Image src={closingEntry.heroUrl} alt="" fill sizes="100vw" className="object-cover" />
            <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-background from-[12%] via-background/80 via-[48%] to-transparent to-[85%]" />
          </>
        )}
        <div className="relative mx-auto w-full max-w-2xl px-5 py-20 sm:px-6 sm:py-28">
          <h2 className="max-w-lg text-balance text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
            Your build deserves a real score.
          </h2>
          <div className="mt-8">
            <GetAppActions showLogin={false} />
          </div>
          {closingEntry && (
            <p className="mt-10 text-[0.8125rem] text-muted">
              Pictured: {closingEntry.vehicleTitle} by @{closingEntry.ownerUsername},{" "}
              <span className="numeral">{closingEntry.score.toFixed(2)}</span> on SORZA.
            </p>
          )}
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
