import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getUnreadNotificationCount } from "@/lib/db/notifications";
import { getUnreadMessageCountForUser } from "@/lib/db/messages";
import { TopTabBar } from "@/components/shell/top-tab-bar";
import { BottomTabBar } from "@/components/shell/bottom-tab-bar";
import { AuthHeaderActions } from "@/components/shell/auth-header-actions";

export async function Header() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <header className="app-bar app-bar-top sticky top-0 z-10 isolate pt-[env(safe-area-inset-top)] will-change-transform">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <Link href="/" aria-label="SORZA">
            <Image src="/logo-mark.png" alt="" width={32} height={32} priority className="logo-ink-dark" />
            <Image src="/logo-mark-dark.png" alt="" width={32} height={32} className="logo-ink-light" />
          </Link>
          <AuthHeaderActions />
        </div>
      </header>
    );
  }

  const supabase = await createClient();
  // All at once: this header renders on every full page load, so each
  // query that waits on another adds a round trip to app launch.
  // The message count degrades to 0 if messaging isn't set up, instead
  // of taking down every page's nav.
  const [profile, notificationCount, messageCount] = await Promise.all([
    getProfileByUserId(supabase, user.id),
    getUnreadNotificationCount(supabase, user.id),
    getUnreadMessageCountForUser(supabase, user.id).catch(() => 0),
  ]);
  const username = profile?.username ?? null;

  return (
    <>
      <TopTabBar username={username} />
      <BottomTabBar username={username} unreadInboxCount={messageCount + notificationCount} />
    </>
  );
}
