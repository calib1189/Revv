"use client";

import { usePathname, useRouter } from "next/navigation";
import { DeleteMeetupButton } from "@/features/meetups/delete-meetup-button";
import { navigateIfStillOn } from "@/lib/navigation/still-on";

export function MeetupDetailDeleteButton({ meetupId }: { meetupId: string }) {
  const router = useRouter();
  // The meet's own page. Once it's deleted, leave it for Discover, but
  // only if they haven't already gone somewhere else while it deleted.
  const pathname = usePathname();
  return <DeleteMeetupButton meetupId={meetupId} onDeleted={() => navigateIfStillOn(pathname, () => router.push("/discover"))} />;
}
