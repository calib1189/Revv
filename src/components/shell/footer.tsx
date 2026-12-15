import Link from "next/link";

export function Footer() {
  return (
    // site-footer: the website's footer. The installed app hides it
    // (globals.css): legal links live in Settings there, and the Amazon
    // disclosure sits beside the Amazon links themselves.
    <footer className="site-footer border-t border-foreground/[0.06] px-4 pb-6 pt-5 text-center text-xs text-muted">
      <nav className="flex flex-wrap items-center justify-center gap-x-4">
        <Link href="/legal/terms" className="py-1.5 transition-colors hover:text-foreground">
          Terms
        </Link>
        <Link href="/legal/privacy" className="py-1.5 transition-colors hover:text-foreground">
          Privacy
        </Link>
        <Link href="/legal/guidelines" className="py-1.5 transition-colors hover:text-foreground">
          Community guidelines
        </Link>
        <Link href="/legal/support" className="py-1.5 transition-colors hover:text-foreground">
          Support
        </Link>
        <span>© {new Date().getFullYear()} SORZA</span>
      </nav>
      {/* Required disclosure, not decoration — SORZA earns a commission on
          qualifying purchases through Amazon links on modification pages.
          Site-wide here as the baseline. /parts (where these were most
          concentrated) currently redirects away — see marketplace-page-
          content.tsx and tabs-shell-content.tsx — since there's nothing
          real on it yet; this disclosure stays regardless. */}
      <p className="mt-2 text-[11px] text-muted/70">
        As an Amazon Associate, SORZA earns from qualifying purchases.
      </p>
    </footer>
  );
}
