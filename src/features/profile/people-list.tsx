import Link from "next/link";
import { Avatar } from "@/features/feed/avatar";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Profile } from "@/lib/db/profiles";

/** A list of people: avatar, name over @handle and a line of their bio,
 * with a hairline between rows that starts where the text does. Flat on
 * the page, no card, the way every social app's follower list reads.
 * Used by Friends, Search and Connections so every list of accounts in
 * the app looks the same. Safe in both server and client components. */
export function PeopleList({
  profiles,
  avatarUrlById = {},
}: {
  profiles: Profile[];
  /** profile id → public avatar URL, where the caller has one. */
  avatarUrlById?: Record<string, string | null>;
}) {
  return (
    <ul className="-mx-4 sm:mx-0">
      {profiles.map((profile) => (
        <li key={profile.id} className="group relative">
          <Link
            href={`/u/${profile.username}`}
            className="flex min-h-[4.25rem] items-center gap-3.5 px-4 py-2 transition-colors duration-150 active:bg-foreground/[0.06] sm:rounded-[14px] sm:px-2"
          >
            <Avatar
              username={profile.username}
              avatarUrl={avatarUrlById[profile.id] ?? null}
              className="h-12 w-12 flex-shrink-0 text-base"
            />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-[0.9375rem] font-semibold leading-tight">
                <span className="truncate">{profile.display_name || profile.username}</span>
                {profile.is_verified && <VerifiedBadge className="h-[15px] w-[15px] flex-shrink-0" />}
              </p>
              <p className="mt-0.5 truncate text-[0.8125rem] text-muted">
                @{profile.username}
                {profile.bio ? ` · ${profile.bio}` : ""}
              </p>
            </div>
          </Link>
          <span aria-hidden className="absolute bottom-0 left-[5.125rem] right-0 h-px bg-border/70 group-last:hidden sm:left-[4.375rem]" />
        </li>
      ))}
    </ul>
  );
}
