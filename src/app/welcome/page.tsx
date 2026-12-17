import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId, markProfileOnboarded } from "@/lib/db/profiles";
import { PlusIcon, UsersIcon, HomeIcon } from "@/components/ui/icons";
import { buttonClassName } from "@/components/ui/button";
import { InviterSection } from "@/features/invites/inviter-section";
import { cookies } from "next/headers";
import { trackEvent } from "@/lib/analytics/track";
import { SOURCE_COOKIE } from "@/lib/analytics/signup-source";

export const metadata = { title: "Welcome" };

const STEPS = [
  {
    href: "/garage/new",
    icon: PlusIcon,
    title: "Rate your car",
    description: "Add a photo and get a score out of 100, your tier, and your spot on the leaderboard. The first rating is free.",
  },
  {
    href: "/search",
    icon: UsersIcon,
    title: "Find people to follow",
    description: "See what other builds look like and get inspired.",
  },
  {
    href: "/feed",
    icon: HomeIcon,
    title: "Browse the feed",
    description: "Scroll through builds and meets from the community.",
  },
] as const;

export default async function WelcomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/welcome");

  const supabase = await createClient();
  const profile = await getProfileByUserId(supabase, user.id);

  // First visit after signing up: credit the account to where its owner
  // first came from (lib/analytics/signup-source).
  if (profile && !profile.onboarded_at) {
    const source = (await cookies()).get(SOURCE_COOKIE)?.value ?? "unknown";
    await trackEvent(supabase, user.id, "signup_source", { source: source.slice(0, 48) });
  }

  try {
    await markProfileOnboarded(supabase, user.id);
  } catch {
    // best-effort — never block the welcome screen on this write
  }

  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const now = Date.now();

  // Google and Apple signups pick their username first, on the
  // full-screen step the root layout shows (FirstRunGate), so by the
  // time this page is visible the name greeting them is their own.
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-6 py-14">
      {/* iOS "Welcome / What's New" sheet: big centred title, a short
          list of icon-led rows, one primary action at the bottom. */}
      <h1 className="animate-section-rise text-balance text-center text-[2.25rem] font-bold leading-[1.1] tracking-[-0.03em]">
        Welcome to <span className="text-accent">SORZA</span>
      </h1>
      <p className="mt-3 text-center text-[1rem] text-muted">
        {profile?.username ? `You're in, @${profile.username}. ` : ""}Start by seeing where your car ranks.
      </p>

      {profile && (
        <div className="animate-section-rise mt-8" style={{ animationDelay: "80ms" }}>
          <InviterSection supabase={supabase} profile={profile} now={now} />
        </div>
      )}

      <div className="mt-10 flex flex-col gap-7">
        {STEPS.map(({ href, icon: Icon, title, description }, i) => (
          <Link
            key={href}
            href={href}
            className="animate-section-rise flex items-start gap-4"
            style={{ animationDelay: `${120 + i * 80}ms` }}
          >
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-[14px] bg-accent/12 text-accent">
              <Icon className="h-6 w-6" />
            </span>
            <span className="min-w-0 pt-0.5">
              <span className="block text-[1rem] font-semibold">{title}</span>
              <span className="mt-0.5 block text-[0.875rem] leading-snug text-muted">{description}</span>
            </span>
          </Link>
        ))}
      </div>

      <Link href="/garage/new" className={buttonClassName("primary", "mt-12 h-12 w-full text-[1rem] font-semibold")}>
        Rate your car
      </Link>
      <Link href="/feed" className="mt-2 py-3 text-center text-[0.9375rem] font-medium text-muted">
        Skip for now
      </Link>
    </div>
  );
}
