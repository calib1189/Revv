import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** One rated active build's SORZA score: the AI rating plus the bonus
 * its car has earned from battle wins and star ratings (rules in
 * lib/rating/score-bonus.ts, worked out live by migration 0140's
 * build_scores; nothing stored). */
export interface BuildScore {
  buildId: string;
  vehicleId: string;
  aiScore: number;
  /** Faded points behind the bonus (see score-bonus.ts). */
  points: number;
  bonus: number;
  score: number;
}

function untyped(supabase: SupabaseClient<Database>): SupabaseClient {
  return supabase as unknown as SupabaseClient;
}

interface Row {
  build_id: string;
  vehicle_id: string;
  ai_score: number | string;
  points: number | string;
  bonus: number | string;
  score: number | string;
}

/** Every rated active build's score, best first, optionally scoped to
 * some vehicles, capped at `limit`, and as of `at` (default now). Until
 * 0140 has run it falls back to the plain AI scores, bonus 0, so nothing
 * breaks while the migration waits. */
export async function listBuildScores(
  supabase: SupabaseClient<Database>,
  options: { vehicleIds?: string[]; limit?: number; at?: Date } = {},
): Promise<BuildScore[]> {
  const { vehicleIds, limit, at } = options;
  if (vehicleIds && vehicleIds.length === 0) return [];

  let query = untyped(supabase).rpc("build_scores", at ? { p_at: at.toISOString() } : {});
  if (vehicleIds) query = query.in("vehicle_id", vehicleIds);
  query = query.order("score", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (!error) {
    return ((data ?? []) as Row[]).map((r) => ({
      buildId: r.build_id,
      vehicleId: r.vehicle_id,
      aiScore: Number(r.ai_score),
      points: Number(r.points),
      bonus: Number(r.bonus),
      score: Number(r.score),
    }));
  }

  // 0140 not applied yet: plain AI scores.
  let fallback = supabase
    .from("builds")
    .select("id, vehicle_id, ai_rating_score")
    .eq("status", "active")
    .not("ai_rating_score", "is", null);
  if (vehicleIds) fallback = fallback.in("vehicle_id", vehicleIds);
  fallback = fallback.order("ai_rating_score", { ascending: false });
  if (limit) fallback = fallback.limit(limit);
  const { data: rows, error: fallbackError } = await fallback;
  if (fallbackError) throw fallbackError;
  return rows.flatMap((b) =>
    b.ai_rating_score === null
      ? []
      : [{ buildId: b.id, vehicleId: b.vehicle_id, aiScore: b.ai_rating_score, points: 0, bonus: 0, score: b.ai_rating_score }],
  );
}

/** vehicle_id -> its active build's score, for the given vehicles. */
export async function getScoresByVehicle(
  supabase: SupabaseClient<Database>,
  vehicleIds: string[],
): Promise<Map<string, BuildScore>> {
  const scores = await listBuildScores(supabase, { vehicleIds });
  return new Map(scores.map((s) => [s.vehicleId, s]));
}
