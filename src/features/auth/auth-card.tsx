import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { AuthBackground } from "@/features/auth/auth-background";

/** The one frame every sign-in-adjacent screen uses. No card: the
 * looping video fills the top of the screen and falls away into the page
 * colour, the wordmark and a large centred title sit where it fades, and
 * the screen's own content follows on the plain page, the way iOS's own
 * sign-in screens read. (A card over the full-height video put every
 * field on a muddy grey scrim, with the terms box as a card in a card.)
 * `icon` swaps the wordmark for a glyph disc on the confirmation screens. */
export function AuthCard({
  title,
  subtitle,
  icon,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative isolate flex flex-1 flex-col">
      <AuthBackground />
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 pb-12 pt-[max(2.5rem,10svh)]">
        <div className="animate-section-rise">
          {icon ? (
            <span className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-fill text-accent [&>svg]:h-7 [&>svg]:w-7">
              {icon}
            </span>
          ) : (
            <Link href="/" aria-label="SORZA home" className="pressable mx-auto mb-5 flex w-fit justify-center">
              <Image src="/logo-full-v2.png" alt="SORZA" width={96} height={96} quality={100} priority />
            </Link>
          )}
          <h1 className="text-balance text-center text-[2rem] font-bold leading-[1.1] tracking-[-0.03em]">{title}</h1>
          {subtitle && (
            <p className="mx-auto mt-2 max-w-[19rem] text-balance text-center text-[0.9375rem] leading-relaxed text-muted">
              {subtitle}
            </p>
          )}
        </div>
        {children && (
          <div className="animate-section-rise mt-8" style={{ animationDelay: "60ms" }}>
            {children}
          </div>
        )}
      </div>
    </div>
  );
}

/** An envelope glyph — the icon set has no mail icon. */
export function MailGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </svg>
  );
}
