import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/seo/json-ld";
import { DEFAULT_OG_IMAGE, meetupJsonLd, metaText, sentence } from "@/lib/seo/site";
import { PageHeader, PageShell } from "@/components/ui/page-header";
import { GroupedList, GroupedRow, RowIcon, SectionTitle } from "@/components/ui/grouped-list";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getMeetupById } from "@/lib/db/meetups";
import { listMeetupMediaForMeetups } from "@/lib/db/meetup-media";
import { getMediaById, getMediaByIds, publicMediaUrl } from "@/lib/db/media";
import { listMeetupAttendees } from "@/lib/db/meetup-attendees";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { composeAttendees, type AttendeeEntry } from "@/lib/meetups/compose-attendees";
import { isMeetupOver } from "@/lib/meetups/attendance";
import { MeetupAttendees } from "@/features/meetups/meetup-attendees";
import { AttendButton, type GarageCarOption } from "@/features/meetups/attend-button";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMeetupViewCount, recordMeetupView } from "@/lib/db/meetup-views";
import { PhotoCarousel } from "@/features/feed/photo-carousel";
import { Avatar } from "@/features/feed/avatar";
import type { CSSProperties } from "react";
import { PinIcon, EyeIcon, LinkIcon, ExternalLinkIcon, RepeatIcon } from "@/components/ui/icons";
import { withCurrentDate } from "@/lib/db/meetups";
import { repeatLabel } from "@/lib/meetups/recurrence";
import Image from "next/image";
import { meetStockPhoto } from "@/lib/stock-photos";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { MeetupDetailDeleteButton } from "@/features/meetups/meetup-detail-delete-button";
import { Callout } from "@/components/ui/callout";
import { formatDateTime } from "@/lib/format/date";
import { formatCompactNumber } from "@/lib/format/compact-number";

/** "instagram.com" from a full link, for the row under "Original post". */
function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "Link";
  }
}

/** A row that leaves SORZA: same look as GroupedRow, opened in a new
 * tab (the system browser in the app), like the shop page's links. */
function ExternalRow({ href, label, detail }: { href: string; label: string; detail: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="relative flex min-h-[48px] items-center gap-3 px-4 py-2.5 transition-colors active:bg-foreground/[0.06]"
      style={{ "--row-inset": "3.625rem" } as CSSProperties}
    >
      <RowIcon color="#0a84ff">
        <LinkIcon />
      </RowIcon>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem]">{label}</p>
        <p className="mt-0.5 truncate text-[0.8125rem] leading-snug text-muted">{detail}</p>
      </div>
      <ExternalLinkIcon className="h-4 w-4 flex-shrink-0 text-muted/60" />
    </a>
  );
}

/** A meet's search result: what, where and when, so "car meet near me"
 * searches can find it. Only a live meet is indexed. */
export async function generateMetadata({ params }: { params: Promise<{ meetupId: string }> }): Promise<Metadata> {
  const { meetupId } = await params;
  const supabase = await createClient();
  const saved = await getMeetupById(supabase, meetupId).catch(() => null);
  if (!saved) return {};
  const meetup = withCurrentDate(saved);
  const dateOptions = { month: "long", day: "numeric", year: "numeric" } as const;
  let when: string;
  try {
    when = new Date(meetup.starts_at).toLocaleDateString("en-US", { ...dateOptions, timeZone: meetup.timezone ?? "UTC" });
  } catch {
    // An unrecognised saved time zone.
    when = new Date(meetup.starts_at).toLocaleDateString("en-US", dateOptions);
  }
  const title = `${meetup.title}: car meet in ${meetup.location_name}`;
  const description = metaText(`${meetup.title} at ${meetup.location_name} on ${when}.${meetup.description ? ` ${sentence(meetup.description)}` : ""} See who's going on SORZA.`);
  return {
    title,
    description,
    alternates: { canonical: `/discover/${meetup.id}` },
    openGraph: { title, description, url: `/discover/${meetup.id}`, images: [DEFAULT_OG_IMAGE] },
    twitter: { title, description },
    ...(meetup.status === "active" ? {} : { robots: { index: false } }),
  };
}

export default async function MeetupDetailPage({
  params,
}: {
  params: Promise<{ meetupId: string }>;
}) {
  const { meetupId } = await params;
  const supabase = await createClient();

  const [savedMeetup, user] = await Promise.all([
    getMeetupById(supabase, meetupId),
    getCurrentUser(),
  ]);
  if (!savedMeetup) notFound();
  // A repeating meet shows the date it's on now, even before the daily
  // job has saved it.
  const meetup = withCurrentDate(savedMeetup);
  const imported = meetup.external_source === "ticketmaster";

  const [host, media] = await Promise.all([
    getProfileByUserId(supabase, meetup.host_id),
    listMeetupMediaForMeetups(supabase, [meetup.id]),
  ]);

  const photos = media.map((m) => ({
    url: publicMediaUrl(supabase, m.media.storage_path),
  }));
  const isHost = user?.id === meetup.host_id;

  if (user) {
    try {
      await recordMeetupView(supabase, meetup.id, user.id);
    } catch {
      // best-effort only
    }
  }
  const viewCount = await getMeetupViewCount(supabase, meetup.id);

  // RSVPs. Fail-soft until 0098_meetup_attendees.sql is applied: the
  // section is left out rather than taking the whole meet page down.
  let attendees: AttendeeEntry[] | null = null;
  try {
    attendees = await composeAttendees(supabase, await listMeetupAttendees(supabase, meetup.id));
  } catch {
    attendees = null;
  }
  const isOver = isMeetupOver(meetup.starts_at);
  const viewerId = user?.id ?? null;
  const myRsvp = attendees?.find((a) => a.userId === viewerId) ?? null;
  // Only a live meet takes RSVPs; a host still sees their pending one
  // without the control.
  const canRsvp = attendees != null && !isOver && meetup.status === "active";
  let myCars: GarageCarOption[] = [];
  if (canRsvp && user) {
    const vehicles = await listVehiclesByOwner(supabase, user.id);
    const heroMedia = await getMediaByIds(
      supabase,
      vehicles.map((v) => v.hero_media_id).filter((id): id is string => Boolean(id)),
    );
    const heroUrlById = new Map(heroMedia.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));
    myCars = vehicles.map((v) => ({
      id: v.id,
      title: v.nickname || `${v.make} ${v.model}`,
      heroUrl: v.hero_media_id ? (heroUrlById.get(v.hero_media_id) ?? null) : null,
    }));
  }

  const start = new Date(meetup.starts_at);
  const hostAvatarMedia = host?.avatar_media_id
    ? await getMediaById(supabase, host.avatar_media_id).catch(() => null)
    : null;
  const hostAvatarUrl = hostAvatarMedia ? publicMediaUrl(supabase, hostAvatarMedia.storage_path) : null;

  return (
    <PageShell width="2xl">
      {meetup.status === "active" && (
        <JsonLd
          data={meetupJsonLd({
            id: meetup.id,
            title: meetup.title,
            description: meetup.description,
            locationName: meetup.location_name,
            startsAt: meetup.starts_at,
            lat: meetup.lat,
            lng: meetup.lng,
          })}
        />
      )}
      <PageHeader title={meetup.title} back={{ href: "/discover", label: "Meets" }} className="mb-5" />

      {isHost && meetup.status === "pending_payment" && (
        <div className="mb-4">
          <Callout tone="danger">
            This meetup is only visible to you until payment finishes. It
            won&apos;t show up for anyone else yet.
          </Callout>
        </div>
      )}

      <div className="flex flex-col gap-6">
        {photos.length > 0 ? (
          <div className="overflow-hidden rounded-[28px] elev-2">
            <PhotoCarousel photos={photos} />
          </div>
        ) : (
          <div className="relative aspect-[16/10] overflow-hidden rounded-[28px] bg-neutral-900 elev-2">
            <Image src={meetStockPhoto(meetup.id)} alt="" fill priority sizes="(min-width: 768px) 672px, 100vw" className="object-cover opacity-80" />
            <span className="absolute bottom-2.5 right-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[0.625rem] font-medium text-white/85 backdrop-blur-sm">
              Stock photo
            </span>
          </div>
        )}

        <div className="glass-raised elev-1 flex items-center gap-4 rounded-[22px] p-4">
          <span className="flex w-14 flex-shrink-0 flex-col items-center overflow-hidden rounded-[14px] bg-white text-center shadow" suppressHydrationWarning>
            <span className="w-full bg-accent py-0.5 text-[0.6875rem] font-bold uppercase text-white" suppressHydrationWarning>
              {start.toLocaleString("en-US", { month: "short" })}
            </span>
            <span className="numeral py-1 text-[1.5rem] leading-none text-neutral-900" suppressHydrationWarning>
              {start.getDate()}
            </span>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[1rem] font-semibold" suppressHydrationWarning>
              {formatDateTime(meetup.starts_at)}
            </p>
            {meetup.repeat && (
              <p className="mt-0.5 flex items-center gap-1 text-[0.875rem] font-medium text-accent" suppressHydrationWarning>
                <RepeatIcon className="h-3.5 w-3.5" />
                {repeatLabel(meetup.starts_at, meetup.repeat, meetup.timezone)}
              </p>
            )}
            <p className="mt-0.5 flex items-center gap-1 text-[0.875rem] text-muted">
              <EyeIcon className="h-3.5 w-3.5" />
              <span className="numeral">{formatCompactNumber(viewCount)}</span> views
            </p>
          </div>
        </div>

        <GroupedList>
          <GroupedRow
            label={meetup.location_name}
            detail="Location"
            icon={
              <RowIcon color="#ff453a">
                <PinIcon />
              </RowIcon>
            }
          />
          {!imported && (
            <GroupedRow
              href={`/u/${host?.username ?? "unknown"}`}
              label={
                <span className="flex items-center gap-1">
                  <span className="truncate">{host?.display_name || host?.username || "unknown"}</span>
                  {host?.is_verified && <VerifiedBadge className="h-[15px] w-[15px]" />}
                </span>
              }
              detail={meetup.shared_by_member ? "Shared by" : "Host"}
              icon={<Avatar username={host?.username ?? "unknown"} avatarUrl={hostAvatarUrl} className="h-[30px] w-[30px] text-xs" />}
            />
          )}
          {meetup.source_url && (
            <ExternalRow
              href={meetup.source_url}
              label={imported ? "Tickets and details" : "Original post"}
              detail={imported ? "Listed on Ticketmaster" : sourceHost(meetup.source_url)}
            />
          )}
        </GroupedList>

        {meetup.shared_by_member && (
          <p className="-mt-3 px-1 text-[0.8125rem] text-muted">
            Shared by a member, not the organizer. Check the original post for the latest details.
          </p>
        )}

        {meetup.description && (
          <section>
            <SectionTitle>About</SectionTitle>
            <p className="whitespace-pre-wrap px-1 text-[0.9375rem] leading-relaxed">{meetup.description}</p>
          </section>
        )}

        {attendees && (
          <MeetupAttendees
            attendees={attendees}
            isOver={isOver}
            viewerId={viewerId}
            control={
              canRsvp ? (
                <AttendButton
                  meetupId={meetup.id}
                  isLoggedIn={user != null}
                  cars={myCars}
                  attending={myRsvp ? { vehicleId: myRsvp.vehicleId } : null}
                />
              ) : undefined
            }
          />
        )}

        {isHost && (
          <div className="glass-raised elev-1 rounded-[22px] px-4 py-3">
            <MeetupDetailDeleteButton meetupId={meetup.id} />
          </div>
        )}
      </div>
    </PageShell>
  );
}
