import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { listBlockedUserIds } from "@/lib/db/blocks";
import { getProfilesByIds } from "@/lib/db/profiles";
import { BlockedUserRow } from "@/features/profile/blocked-user-row";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { BlockIcon } from "@/components/ui/icons";

export const metadata = { title: "Blocked accounts" };

export default async function BlockedAccountsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/settings/blocked");

  const supabase = await createClient();
  const blockedIds = await listBlockedUserIds(supabase, user.id);
  const profiles = await getProfilesByIds(supabase, blockedIds);

  return (
    <PageShell>
      <PageHeader
        title="Blocked accounts"
        back={{ href: "/settings", label: "Settings" }}
        description="You don't see their posts, and they can't follow or message you. Unblock anyone to bring them back."
      />
      {profiles.length === 0 ? (
        <EmptyState
          card
          icon={<BlockIcon />}
          title="No blocked accounts"
          body="Press and hold a post, or use the ••• menu on a profile, to block someone."
        />
      ) : (
        <ul className="glass-raised elev-1 divide-y divide-border overflow-hidden rounded-[22px]">
          {profiles.map((profile) => (
            <BlockedUserRow
              key={profile.id}
              userId={profile.id}
              username={profile.username}
              displayName={profile.display_name}
            />
          ))}
        </ul>
      )}
    </PageShell>
  );
}
