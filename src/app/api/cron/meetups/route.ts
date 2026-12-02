import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { isCronAuthorized } from "@/lib/cron/authorize";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { listDueRepeatingMeetups, rollRepeatingMeetup, saveImportedMeetups } from "@/lib/db/meetups";
import { fetchTicketmasterCarEvents } from "@/lib/meetups/ticketmaster";

// Up to 40 paced Ticketmaster searches, then the writes.
export const maxDuration = 60;

/**
 * Daily (vercel.json). Moves every repeating meet whose date is over on
 * to its next date, then lists upcoming car shows from Ticketmaster.
 * The import runs only once TICKETMASTER_API_KEY and
 * MEETUP_IMPORT_HOST_ID (the profile imported shows are listed under)
 * are both set. Safe to run twice: rolls are guarded on the old date,
 * imports are keyed on the Ticketmaster event id.
 */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const service = createServiceRoleClient();

  let rolled = 0;
  for (const meetup of await listDueRepeatingMeetups(service)) {
    if (await rollRepeatingMeetup(service, meetup)) rolled += 1;
  }

  const apiKey = process.env.TICKETMASTER_API_KEY;
  const hostId = process.env.MEETUP_IMPORT_HOST_ID;
  let imported: { added: number; updated: number } | "not configured" | { error: string } = "not configured";
  if (apiKey && hostId) {
    try {
      imported = await saveImportedMeetups(service, hostId, await fetchTicketmasterCarEvents(apiKey));
    } catch (err) {
      // Rolled meets above are already saved; report the import failure.
      imported = { error: err instanceof Error ? err.message : "import failed" };
    }
  }

  revalidatePath("/discover");
  return NextResponse.json({ rolled, imported });
}
