import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMediaById, publicMediaUrl } from "@/lib/db/media";
import { getAdminQueueCounts } from "@/lib/admin/queue-counts";
import { listOtherAccounts } from "@/features/auth/other-accounts";
import { SettingsHome } from "@/features/settings/settings-home";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings");

  const supabase = await createClient();
  // Neither waits on the other, so they go together.
  const [profile, otherAccounts] = await Promise.all([
    getProfileByUserId(supabase, user.id),
    listOtherAccounts(supabase, user.id),
  ]);
  const avatarMedia = profile?.avatar_media_id
    ? await getMediaById(supabase, profile.avatar_media_id).catch(() => null)
    : null;
  const avatarUrl = avatarMedia ? publicMediaUrl(supabase, avatarMedia.storage_path) : null;
  // How much is waiting on an admin — shown on the Admin row so it's
  // visible from here without opening the dashboard.
  const pendingForAdmin = profile?.is_admin
    ? await getAdminQueueCounts(supabase)
        .then((counts) => counts.total)
        .catch(() => 0)
    : 0;

  return (
    <SettingsHome
      profile={profile ? { username: profile.username, displayName: profile.display_name, isAdmin: profile.is_admin } : null}
      email={user.email ?? null}
      avatarUrl={avatarUrl}
      pendingForAdmin={pendingForAdmin}
      otherAccounts={otherAccounts}
    />
  );
}
