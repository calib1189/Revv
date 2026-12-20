import { SorzaLoader } from "@/components/ui/sorza-loader";

/** Sits exactly where the tab pager's Feed panel draws its own loader
 * (tab-pager-shell.tsx: the slot starts under the header, at the top of
 * the screen, and ends at the bottom bar), so the mark doesn't jump when
 * the pager replaces this. */
export default function FeedLoading() {
  return (
    <div
      className="flex h-[calc(100dvh-var(--bottom-nav-h))] w-full items-center justify-center"
      style={{ marginTop: "calc(-1 * (3.5rem + env(safe-area-inset-top)))" }}
      aria-busy="true"
    >
      <SorzaLoader className="h-16 w-16 text-foreground" />
    </div>
  );
}
