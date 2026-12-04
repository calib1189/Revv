import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { listAllProfilesBrief } from "@/lib/db/profiles";
import { listTalkedToUserIds } from "@/lib/db/conversations";
import { listBlockedEitherWay } from "@/lib/db/blocks";
import { founderDmRecipients } from "@/lib/admin/founder-dm";

export interface FounderDmAudience {
  recipients: { id: string; username: string; display_name: string | null }[];
  talkedToCount: number;
}

/** Who a founder DM from this account would reach right now. Admin-only
 * callers, with the service-role client (blocks and other people's
 * conversations aren't visible through RLS). */
export async function loadFounderDmAudience(
  service: SupabaseClient<Database>,
  senderId: string,
): Promise<FounderDmAudience> {
  const [profiles, talkedTo, blocked] = await Promise.all([
    listAllProfilesBrief(service),
    listTalkedToUserIds(service, senderId),
    listBlockedEitherWay(service, senderId),
  ]);
  const ids = new Set(founderDmRecipients({ senderId, profiles, talkedTo, blocked }));
  return {
    recipients: profiles.filter((p) => ids.has(p.id)),
    talkedToCount: talkedTo.size,
  };
}
