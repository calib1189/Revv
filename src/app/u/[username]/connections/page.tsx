import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUsername } from "@/lib/db/profiles";
import { getFollowerCount, getFollowingCount, listFollowerIds, listFollowingIds } from "@/lib/db/follows";
import { loadPeople } from "@/features/profile/load-people";
import { PeopleList } from "@/features/profile/people-list";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { SegmentedLinks } from "@/components/ui/segmented-links";
import { EmptyState } from "@/components/ui/empty-state";
import { UsersIcon } from "@/components/ui/icons";
import { formatCompactNumber } from "@/lib/format/compact-number";

type Tab = "followers" | "following";

/** Anyone's followers / following, reached by tapping those counts on a
 * profile. Follows are publicly readable (0001_init.sql), same as the
 * counts themselves, so this needs no login. */
export default async function ConnectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ username: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { username } = await params;
  const { tab: rawTab } = await searchParams;
  const tab: Tab = rawTab === "following" ? "following" : "followers";

  const supabase = await createClient();
  const profile = await getProfileByUsername(supabase, username);
  if (!profile) notFound();

  const [followerIds, followingIds, followerCount, followingCount] = await Promise.all([
    listFollowerIds(supabase, profile.id),
    listFollowingIds(supabase, profile.id),
    // The tab labels use the real counts: the id lists stop at 1000 rows.
    getFollowerCount(supabase, profile.id),
    getFollowingCount(supabase, profile.id),
  ]);
  const ids = tab === "followers" ? followerIds : followingIds;
  // In follow order (most recent first), read in chunks.
  const { people: ordered, avatarUrlById } = await loadPeople(supabase, ids);

  const name = profile.display_name || profile.username;

  return (
    <PageShell>
      <PageHeader
        title={name}
        eyebrow={profile.display_name ? `@${profile.username}` : undefined}
        back={{ href: `/u/${profile.username}`, label: "Profile" }}
        className="mb-5"
      />

      <SegmentedLinks
        className="mb-6"
        options={[
          {
            href: `/u/${profile.username}/connections?tab=followers`,
            label: `Followers · ${formatCompactNumber(followerCount)}`,
            active: tab === "followers",
          },
          {
            href: `/u/${profile.username}/connections?tab=following`,
            label: `Following · ${formatCompactNumber(followingCount)}`,
            active: tab === "following",
          },
        ]}
      />

      {ordered.length === 0 ? (
        <EmptyState
          card
          icon={<UsersIcon />}
          title={tab === "followers" ? "No followers yet" : "Not following anyone yet"}
          body={
            tab === "followers"
              ? `When people follow ${name}, they'll show up here.`
              : `When ${name} follows people, they'll show up here.`
          }
        />
      ) : (
        <PeopleList profiles={ordered} avatarUrlById={avatarUrlById} />
      )}
    </PageShell>
  );
}
