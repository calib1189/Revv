import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/supabase/database.types";
import type { BuildRatingSubscores } from "@/lib/providers/rating-provider";
import { getScoresByVehicle, listBuildScores, type BuildScore } from "@/lib/db/build-scores";

export type Build = Database["public"]["Tables"]["builds"]["Row"];
export type BuildInsert = Database["public"]["Tables"]["builds"]["Insert"];

/** A build with its SORZA score: `score` is what every screen shows and
 * ranks by (AI rating plus the community bonus, lib/rating/score-bonus.ts);
 * `ai_rating_score` stays the AI's own number, for re-rating and the
 * breakdown. Null score means unrated. */
export type ScoredBuild = Build & { score: number | null; score_bonus: number };

function withScore(build: Build, scores: ReadonlyMap<string, BuildScore>): ScoredBuild {
  const s = build.status === "active" ? scores.get(build.vehicle_id) : undefined;
  return {
    ...build,
    score: s && s.buildId === build.id ? s.score : build.ai_rating_score,
    score_bonus: s && s.buildId === build.id ? s.bonus : 0,
  };
}

/** Scores for a handful of vehicles; an error here never costs the page
 * its build, it just shows the plain AI score. */
function scoresFor(supabase: SupabaseClient<Database>, vehicleIds: string[]): Promise<Map<string, BuildScore>> {
  return getScoresByVehicle(supabase, vehicleIds).catch((err) => {
    console.error("build scores failed:", err);
    return new Map<string, BuildScore>();
  });
}

export async function getActiveBuild(
  supabase: SupabaseClient<Database>,
  vehicleId: string,
): Promise<ScoredBuild | null> {
  const [{ data, error }, scores] = await Promise.all([
    supabase.from("builds").select("*").eq("vehicle_id", vehicleId).eq("status", "active").maybeSingle(),
    scoresFor(supabase, [vehicleId]),
  ]);

  if (error) throw error;
  return data ? withScore(data, scores) : null;
}

/** One active build per vehicle_id, for card grids that need a rating
 * badge without an N+1 query per vehicle. */
export async function listActiveBuildsByVehicleIds(
  supabase: SupabaseClient<Database>,
  vehicleIds: string[],
): Promise<Map<string, ScoredBuild>> {
  if (vehicleIds.length === 0) return new Map();

  const [{ data, error }, scores] = await Promise.all([
    supabase.from("builds").select("*").eq("status", "active").in("vehicle_id", vehicleIds),
    scoresFor(supabase, vehicleIds),
  ]);

  if (error) throw error;
  return new Map(data.map((build) => [build.vehicle_id, withScore(build, scores)]));
}

/** Highest-scoring active builds, best first, for the leaderboard
 * (ranked by the full SORZA score, bonus included). Unrated builds are
 * excluded rather than sorted to the bottom, since "unrated" isn't a
 * rank. Pass `vehicleIds` to scope this to one category's board (see
 * listVehicleIdsByCategory); omit it for every category at once. */
export async function listTopRatedBuilds(
  supabase: SupabaseClient<Database>,
  limit = 50,
  vehicleIds?: string[],
): Promise<(ScoredBuild & { score: number })[]> {
  const top = await listBuildScores(supabase, { vehicleIds, limit });
  if (top.length === 0) return [];
  const { data, error } = await supabase.from("builds").select("*").in("id", top.map((t) => t.buildId));
  if (error) throw error;
  const byId = new Map(data.map((b) => [b.id, b]));
  return top.flatMap((t) => {
    const build = byId.get(t.buildId);
    return build ? [{ ...build, score: t.score, score_bonus: t.bonus }] : [];
  });
}

/** The whole board, kept small, for working out how places moved
 * (lib/leaderboard/movement.ts): each build's AI score and when it was
 * given, plus its community bonus now and as it stood at `then`. */
export async function listBoardScores(
  supabase: SupabaseClient<Database>,
  vehicleIds: string[],
  then: Date,
): Promise<{ buildId: string; score: number; ratedAt: string | null; bonus: number; bonusThen: number }[]> {
  if (vehicleIds.length === 0) return [];
  const [{ data, error }, now, before] = await Promise.all([
    supabase
      .from("builds")
      .select("id, ai_rating_score, ai_rating_rated_at")
      .eq("status", "active")
      .not("ai_rating_score", "is", null)
      .in("vehicle_id", vehicleIds)
      .order("ai_rating_score", { ascending: false })
      .limit(2000),
    listBuildScores(supabase, { vehicleIds }).catch(() => [] as BuildScore[]),
    listBuildScores(supabase, { vehicleIds, at: then }).catch(() => [] as BuildScore[]),
  ]);
  if (error) throw error;
  const bonusNow = new Map(now.map((s) => [s.buildId, s.bonus]));
  const bonusThen = new Map(before.map((s) => [s.buildId, s.bonus]));
  return data.flatMap((row) =>
    row.ai_rating_score === null
      ? []
      : [
          {
            buildId: row.id,
            score: row.ai_rating_score,
            ratedAt: row.ai_rating_rated_at,
            bonus: bonusNow.get(row.id) ?? 0,
            bonusThen: bonusThen.get(row.id) ?? 0,
          },
        ],
  );
}

export async function getBuildById(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<Build | null> {
  const { data, error } = await supabase
    .from("builds")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function createBuild(
  supabase: SupabaseClient<Database>,
  input: BuildInsert,
): Promise<Build> {
  const { data, error } = await supabase
    .from("builds")
    .insert(input)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function updateBuildStatus(
  supabase: SupabaseClient<Database>,
  id: string,
  status: Build["status"],
): Promise<Build> {
  const { data, error } = await supabase
    .from("builds")
    .update({ status })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/** Callable only with a service-role client — protect_ai_rating_columns
 * (0088) silently reverts every ai_rating_ and ai_rating_pending_ column
 * on any write coming from the 'authenticated' role, regardless of RLS.
 * This is the one legitimate write path: confirmBuildRatingAction, after
 * verifying (via getPendingBuildRating) that the values being promoted
 * are what the server itself generated, not whatever a caller supplied. */
export async function updateBuildRating(
  supabase: SupabaseClient<Database>,
  id: string,
  rating: {
    score: number;
    strengths: string;
    limitingFactors: string;
    subscores: BuildRatingSubscores;
  },
): Promise<Build> {
  const { data, error } = await supabase
    .from("builds")
    .update({
      ai_rating_score: rating.score,
      ai_rating_strengths: rating.strengths,
      ai_rating_limiting_factors: rating.limitingFactors,
      ai_rating_subscores: rating.subscores as unknown as Json,
      ai_rating_rated_at: new Date().toISOString(),
      // Cleared in the same write a rating is promoted, so a stale
      // pending value can never be confirmed twice.
      ai_rating_pending_score: null,
      ai_rating_pending_strengths: null,
      ai_rating_pending_limiting_factors: null,
      ai_rating_pending_subscores: null,
      ai_rating_pending_is_mock: null,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export interface PendingBuildRating {
  score: number;
  strengths: string;
  limitingFactors: string;
  subscores: BuildRatingSubscores;
  isMock: boolean;
}

/** Stores exactly what provider.rateBuild() returned — called only with a
 * service-role client, right after that real call resolves
 * (generateBuildRatingAction). This is the one place rating content is
 * ever written from server-derived data rather than a caller's own
 * input, which is what makes confirming it afterward trustworthy. */
export async function savePendingBuildRating(
  supabase: SupabaseClient<Database>,
  id: string,
  rating: PendingBuildRating,
): Promise<void> {
  const { error } = await supabase
    .from("builds")
    .update({
      ai_rating_pending_score: rating.score,
      ai_rating_pending_strengths: rating.strengths,
      ai_rating_pending_limiting_factors: rating.limitingFactors,
      ai_rating_pending_subscores: rating.subscores as unknown as Json,
      ai_rating_pending_is_mock: rating.isMock,
    })
    .eq("id", id);
  if (error) throw error;
}

/** What confirmBuildRatingAction actually promotes — null when nothing's
 * pending (never generated, or already confirmed/cleared), which the
 * action treats as "nothing to confirm" rather than trusting a caller to
 * supply the content itself. */
export async function getPendingBuildRating(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<PendingBuildRating | null> {
  const { data, error } = await supabase
    .from("builds")
    .select(
      "ai_rating_pending_score, ai_rating_pending_strengths, ai_rating_pending_limiting_factors, ai_rating_pending_subscores, ai_rating_pending_is_mock",
    )
    .eq("id", id)
    .single();

  if (error) throw error;
  return pendingRatingFromBuild(data);
}

type PendingColumns = Pick<
  Build,
  | "ai_rating_pending_score"
  | "ai_rating_pending_strengths"
  | "ai_rating_pending_limiting_factors"
  | "ai_rating_pending_subscores"
  | "ai_rating_pending_is_mock"
>;

/** The generated-but-unsaved rating held on a build row, or null. Used by
 * the owner's vehicle page so a rating they didn't save yet is still
 * there to save when they come back, instead of only living on the
 * screen that generated it. */
export function pendingRatingFromBuild(row: PendingColumns): PendingBuildRating | null {
  if (
    row.ai_rating_pending_score == null ||
    row.ai_rating_pending_strengths == null ||
    row.ai_rating_pending_limiting_factors == null ||
    row.ai_rating_pending_subscores == null
  ) {
    return null;
  }
  return {
    score: row.ai_rating_pending_score,
    strengths: row.ai_rating_pending_strengths,
    limitingFactors: row.ai_rating_pending_limiting_factors,
    subscores: row.ai_rating_pending_subscores as unknown as BuildRatingSubscores,
    isMock: row.ai_rating_pending_is_mock ?? false,
  };
}

/** Throws away an unsaved rating the owner chose to discard. Service-role
 * only, like every other write to these columns (0088). */
export async function clearPendingBuildRating(supabase: SupabaseClient<Database>, id: string): Promise<void> {
  const { error } = await supabase
    .from("builds")
    .update({
      ai_rating_pending_score: null,
      ai_rating_pending_strengths: null,
      ai_rating_pending_limiting_factors: null,
      ai_rating_pending_subscores: null,
      ai_rating_pending_is_mock: null,
    })
    .eq("id", id);
  if (error) throw error;
}

/** Records what the saved rating was judged on (lib/rating/score-hold).
 * A write of its own, best-effort, so ratings keep saving on a database
 * that doesn't have 0147's column yet. Service role only (0147). */
export async function saveRatingInputHash(
  supabase: SupabaseClient<Database>,
  id: string,
  hash: string,
): Promise<void> {
  const { error } = await supabase.from("builds").update({ ai_rating_input_hash: hash }).eq("id", id);
  if (error) throw error;
}

/** Marks the moment an AI rating call actually happened — independent of
 * ai_rating_rated_at (only set when a rating is confirmed). This is what
 * the 24h rate limit checks in generateBuildRatingAction: without it, a
 * generated-but-discarded rating left no trace, so re-rating could be
 * spammed indefinitely just by never clicking "Show this rating". */
export async function markBuildRatingAttempt(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<void> {
  const { error } = await supabase
    .from("builds")
    .update({ ai_rating_last_attempt_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}

/** Just the score column, for percentile math (see lib/rating/percentile.ts)
 * — the leaderboard's own eligibility population (active, rated, and
 * optionally scoped to a category's verified vehicle ids), not every
 * build ever rated. */
export async function listAllRatingScores(
  supabase: SupabaseClient<Database>,
  vehicleIds?: string[],
): Promise<number[]> {
  const scores = await listBuildScores(supabase, { vehicleIds });
  return scores.map((s) => s.score);
}

export async function updateBuildBudget(
  supabase: SupabaseClient<Database>,
  id: string,
  budgetCents: number | null,
): Promise<Build> {
  const { data, error } = await supabase
    .from("builds")
    .update({ budget_cents: budgetCents })
    .eq("id", id)
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteBuild(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<void> {
  const { error } = await supabase.from("builds").delete().eq("id", id);
  if (error) throw error;
}

/** Vehicles get their build lazily, on first use (e.g. adding a mod). */
export async function getOrCreateActiveBuild(
  supabase: SupabaseClient<Database>,
  vehicleId: string,
): Promise<Build> {
  const existing = await getActiveBuild(supabase, vehicleId);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("builds")
    .insert({ vehicle_id: vehicleId, status: "active" })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

/** How many OTHER builds have copy-built from any of `buildIds` — for
 * the "someone copied your build" achievement. Never counts a build
 * copying itself since copied_from_build_id always points at a
 * different build's id. */
export async function countBuildsCopiedFrom(
  supabase: SupabaseClient<Database>,
  buildIds: string[],
): Promise<number> {
  if (buildIds.length === 0) return 0;
  const { count, error } = await supabase
    .from("builds")
    .select("*", { count: "exact", head: true })
    .in("copied_from_build_id", buildIds);
  if (error) throw error;
  return count ?? 0;
}

/** Each vehicle's SORZA score on its active build (null when unrated). */
export async function listActiveBuildScores(
  supabase: SupabaseClient<Database>,
  vehicleIds: string[],
): Promise<Map<string, number | null>> {
  if (vehicleIds.length === 0) return new Map();
  const scores = await getScoresByVehicle(supabase, vehicleIds);
  return new Map(vehicleIds.map((id) => [id, scores.get(id)?.score ?? null]));
}
