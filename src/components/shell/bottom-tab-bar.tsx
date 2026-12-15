"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UsersIcon, CommentIcon, PersonIcon, CrewIcon } from "@/components/ui/icons";
import { CreateMenu } from "@/components/shell/create-menu";
import { useTabPagerContext } from "@/components/shell/tab-pager-context";
import { TAB_HREFS } from "@/components/shell/tab-order";
import { useLaunchPrefetch } from "@/lib/navigation/prefetch";

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** One tab, drawn the way iOS draws them: the icon and its label tinted
 * when it's the screen you're on, nothing behind them. The active icon's
 * stroke also thickens a step, so the state still reads for anyone who
 * can't tell the accent from the idle grey. (It used to be a tinted pill
 * behind the icon, and before that a glow; both are decoration the
 * house style rules out.) */
function TabItem({
  href,
  label,
  active,
  badge,
  immersive,
  children,
}: {
  href: string;
  label: string;
  active: boolean;
  badge?: number;
  immersive: boolean;
  children: React.ReactNode;
}) {
  const idle = immersive ? "text-white/65" : "text-muted";
  return (
    <Link
      href={href}
      aria-label={badge ? `${label}, ${badge} unread` : label}
      aria-current={active ? "page" : undefined}
      className={`flex w-[4.5rem] flex-col items-center justify-center gap-[3px] transition-[transform,color] duration-150 ease-[var(--ease-ios)] active:scale-[0.9] ${
        active ? (immersive ? "text-white" : "text-accent") : idle
      } ${active ? "[&_svg]:[stroke-width:2.1]" : ""}`}
    >
      <span className="relative flex h-6 w-6 items-center justify-center [&>svg]:h-6 [&>svg]:w-6">
        {children}
        {badge !== undefined && badge > 0 && (
          <span
            className={`absolute -right-2 -top-1 flex h-[1.0625rem] min-w-[1.0625rem] items-center justify-center rounded-full bg-accent px-[5px] text-[0.625rem] font-bold tabular-nums leading-none text-white ring-2 ${
              immersive ? "ring-black" : "ring-[var(--bar-bg)]"
            }`}
          >
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span
        className={`text-[0.625rem] leading-none tracking-[0.01em] ${active ? "font-semibold" : "font-medium"}`}
      >
        {label}
      </span>
    </Link>
  );
}

// Feed no longer gets its own icon here — it's the top tab bar's first
// tab (top-tab-bar.tsx) now, and having it in both places was
// redundant once Feed became a real swipeable tab there rather than a
// separate destination.
export function BottomTabBar({
  username,
  unreadInboxCount,
}: {
  username: string | null;
  unreadInboxCount: number;
}) {
  const pathname = usePathname();
  const { activeIndex } = useTabPagerContext();
  const profileHref = username ? `/u/${username}` : "/settings/profile";
  useLaunchPrefetch(username ? [profileHref, "/messages", "/notifications", "/friends", "/crews"] : []);
  // Same rule as TopTabBar's immersive header: over the full-bleed video
  // feed the bar goes solid black in both themes, the way TikTok's does,
  // rather than a bright light-theme panel sitting on dark video.
  const immersive = activeIndex !== null ? TAB_HREFS[activeIndex] === "/feed" : pathname === "/feed";

  return (
    // data-bottom-nav: slid out of the way while a sheet is up — see
    // useHideBottomNav and its rule in globals.css.
    <nav
      data-bottom-nav
      className={`fixed inset-x-0 bottom-0 z-[15] pb-[var(--bottom-nav-pad)] ${
        immersive ? "bg-black shadow-[inset_0_0.5px_0_rgb(255_255_255/0.12)]" : "app-bar app-bar-bottom"
      }`}
    >
      <div className="mx-auto flex h-[3.25rem] max-w-lg items-stretch justify-around px-2">
        <TabItem href="/friends" label="Friends" active={isActive(pathname, "/friends")} immersive={immersive}>
          <UsersIcon />
        </TabItem>

        <TabItem href="/crews" label="Crews" active={isActive(pathname, "/crews")} immersive={immersive}>
          <CrewIcon />
        </TabItem>

        <CreateMenu immersive={immersive} />

        <TabItem
          href="/messages"
          label="Inbox"
          active={isActive(pathname, "/messages") || isActive(pathname, "/notifications")}
          badge={unreadInboxCount}
          immersive={immersive}
        >
          <CommentIcon />
        </TabItem>

        <TabItem href={profileHref} label="Profile" active={isActive(pathname, profileHref)} immersive={immersive}>
          <PersonIcon />
        </TabItem>
      </div>
    </nav>
  );
}
