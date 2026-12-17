import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Attempts in the last 24 hours: this visitor's, and everyone's.
 * Service-role client only (the table has no policies). Throws if the
 * table can't be read, so the caller fails closed: this gate guards spend. */
export async function countQuickRateAttempts(
  serviceRole: SupabaseClient<Database>,
  ipHash: string,
): Promise<{ visitor: number; everyone: number }> {
  const since = new Date(Date.now() - DAY_MS).toISOString();
  const [mine, all] = await Promise.all([
    serviceRole.from("quick_rate_attempts").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", since),
    serviceRole.from("quick_rate_attempts").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);
  if (mine.error) throw mine.error;
  if (all.error) throw all.error;
  return { visitor: mine.count ?? 0, everyone: all.count ?? 0 };
}

export async function recordQuickRateAttempt(serviceRole: SupabaseClient<Database>, ipHash: string): Promise<void> {
  const { error } = await serviceRole.from("quick_rate_attempts").insert({ ip_hash: ipHash });
  if (error) throw error;
}
