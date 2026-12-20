import { RefreshOnVisit } from "@/components/shell/refresh-on-visit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { listNotifications } from "@/lib/db/notifications";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listPostMediaForPosts } from "@/lib/db/post-media";
import { listFollowingIds } from "@/lib/db/follows";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { MarkAllReadButton } from "@/features/notifications/mark-all-read-button";
import { EmptyState } from "@/components/ui/empty-state";
import { BackIcon, BellIcon } from "@/components/ui/icons";
import { NotificationRow, NotificationSectionTitle } from "@/features/notifications/notification-row";
import { getShopReviewPlaceIds } from "@/lib/db/shop-reviews";
import { groupNotifications, groupedVerb } from "@/lib/notifications/group";
import { NOTIFICATION_VERBS } from "@/lib/notifications/verbs";

const KIND_VERB = NOTIFICATION_VERBS;

const DAY_MS = 24 * 60 * 60 * 1000;

export default async function NotificationsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/notifications");

  const supabase = await createClient();
  const notifications = await listNotifications(supabase, user.id);

  const actorIds = [
    ...new Set(
      notifications
        .map((n) => n.actor_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  // Everything below depends only on the notifications, so it's read
  // at once rather than one person (or one post) at a time.
  const postIds = [
    ...new Set(
      notifications
        .filter((n) => n.target_type === "post" && n.target_id)
        .map((n) => n.target_id as string),
    ),
  ];
  const [actors, postMedia, followingIds] = await Promise.all([
    getProfilesByIds(supabase, actorIds),
    // Best-effort: a missing thumbnail just leaves the row without one.
    listPostMediaForPosts(supabase, postIds).catch(() => []),
    listFollowingIds(supabase, user.id).catch(() => [] as string[]),
  ]);
  const following = new Set(followingIds);
  // The post's first photo or video, shown at the end of its row the way
  // Instagram shows what was liked.
  const thumbByPostId = new Map<string, { url: string; kind: "image" | "video" }>();
  for (const pm of postMedia) {
    if (thumbByPostId.has(pm.post_id) || !pm.media) continue;
    thumbByPostId.set(pm.post_id, { url: publicMediaUrl(supabase, pm.media.storage_path), kind: pm.media.kind });
  }
  const usernameByActorId = new Map(actors.map((a) => [a.id, a.username]));
  // A shop review links to its shop, whose id is a Google place id rather
  // than the review's own id.
  const placeIdByReviewId = await getShopReviewPlaceIds(
    supabase,
    notifications
      .filter((n) => n.target_type === "shop_review" && n.target_id)
      .map((n) => n.target_id as string),
  ).catch(() => new Map<string, string>());
  const verifiedActorIds = new Set(actors.filter((a) => a.is_verified).map((a) => a.id));
  // Best-effort: a missing avatar just falls back to the initial.
  const avatarMedia = await getMediaByIds(
    supabase,
    actors.map((a) => a.avatar_media_id).filter((id): id is string => Boolean(id)),
  ).catch(() => []);
  const avatarUrlByMediaId = new Map(
    avatarMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]),
  );
  const avatarUrlByActorId = new Map(
    actors.map((a) => [a.id, a.avatar_media_id ? (avatarUrlByMediaId.get(a.avatar_media_id) ?? null) : null]),
  );

  const hasUnread = notifications.some((n) => !n.read_at);

  // Mail-style sections by age. Computed at request time on the server.
  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const now = Date.now();
  const groups: { title: string; items: typeof notifications }[] = [
    { title: "Today", items: [] },
    { title: "This Week", items: [] },
    { title: "Earlier", items: [] },
  ];
  for (const n of notifications) {
    const age = now - new Date(n.created_at).getTime();
    groups[age < DAY_MS ? 0 : age < 7 * DAY_MS ? 1 : 2].items.push(n);
  }

  // eslint-disable-next-line react-hooks/purity -- server component, rendered per request
  const renderedAt = Date.now();
  return (
    <div className="mx-auto w-full max-w-lg flex-1 pb-16 pt-3 sm:pt-8">
      <RefreshOnVisit renderedAt={renderedAt} />
      {/* Same shape as the inbox it opens from (app/messages/page.tsx). */}
      <header className="grid h-12 grid-cols-[1fr_auto_1fr] items-center px-4">
        <Link href="/messages" data-own-nav="" aria-label="Back to inbox" className="pressable -ml-2 flex h-9 w-9 items-center justify-center rounded-full">
          <BackIcon className="h-5 w-5" />
        </Link>
        <h1 className="text-[1.0625rem] font-bold">Activity</h1>
        <div className="flex justify-end">{hasUnread && <MarkAllReadButton />}</div>
      </header>

      {notifications.length === 0 ? (
        <div className="px-4 pt-4">
        <EmptyState
          card
          icon={<BellIcon />}
          title="No activity yet"
          body="Likes, comments, and new followers show up here."
        />
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-4">
          {groups
            .filter((g) => g.items.length > 0)
            .map((group) => (
              <section key={group.title}>
                <NotificationSectionTitle>{group.title}</NotificationSectionTitle>
                <ul>
                  {/* Repeats from one person fold into one row
                      ("liked 2 of your posts"); the newest one leads. */}
                  {groupNotifications(group.items).map(({ lead: n, targetCount, unread }) => {
                    const username = n.actor_id
                      ? (usernameByActorId.get(n.actor_id) ?? "unknown")
                      : "SORZA";
                    const verb = groupedVerb(n.kind, targetCount, KIND_VERB[n.kind] ?? n.kind);
                    const href =
                      n.kind === "follow" || n.kind === "invite_joined"
                        ? `/u/${username}`
                        : n.target_type === "crew" && n.target_id
                          ? n.kind === "crew_join_request"
                            ? `/crews/${n.target_id}/requests`
                            : `/crews/${n.target_id}`
                          : n.target_type === "post" && n.target_id
                            ? `/p/${n.target_id}`
                          : n.target_type === "story" && n.target_id
                            ? `/stories/${n.target_id}`
                            : n.target_type === "meetup" && n.target_id
                              ? `/discover/${n.target_id}`
                              : n.target_type === "vehicle" && n.target_id
                                ? `/garage/${n.target_id}`
                                : n.target_type === "battle" && n.target_id
                                  ? `/battle/${n.target_id}`
                                : n.target_type === "shop_review" && n.target_id && placeIdByReviewId.get(n.target_id)
                                  ? `/discover/shop/${encodeURIComponent(placeIdByReviewId.get(n.target_id)!)}`
                                : n.target_type === "coins"
                                  ? "/store"
                                : n.target_type === "ad_campaign"
                                  ? // No dedicated page for an advertiser to view their
                                    // own campaign yet — this at least lands somewhere
                                    // the now-live ad could plausibly be seen.
                                    "/feed"
                                  : "#";

                    const thumb =
                      n.target_type === "post" && n.target_id ? (thumbByPostId.get(n.target_id) ?? null) : null;
                    // A new follower you don't follow yet gets the button
                    // right in the row, the way every social app does it.
                    const followBack =
                      n.kind === "follow" && n.actor_id && n.actor_id !== user.id && !following.has(n.actor_id)
                        ? { id: n.actor_id, username }
                        : null;

                    return (
                      <NotificationRow
                        key={n.id}
                        href={href}
                        kind={n.kind}
                        username={username}
                        avatarUrl={n.actor_id ? (avatarUrlByActorId.get(n.actor_id) ?? null) : null}
                        fromSorza={!n.actor_id}
                        verified={Boolean(n.actor_id && verifiedActorIds.has(n.actor_id))}
                        verb={verb}
                        createdAt={n.created_at}
                        unread={unread}
                        thumb={thumb}
                        followBack={followBack}
                        profileHref={n.actor_id && usernameByActorId.has(n.actor_id) ? `/u/${username}` : null}
                      />
                    );
                  })}
                </ul>
              </section>
            ))}
        </div>
      )}
    </div>
  );
}
