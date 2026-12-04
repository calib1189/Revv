import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** Proof someone posted about SORZA, waiting on an admin (0146). */
export type ShareProof = Database["public"]["Tables"]["share_proofs"]["Row"];

/** This person's newest proof, or null. RLS only returns their own. */
export async function getLatestShareProof(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<ShareProof | null> {
  const { data, error } = await supabase
    .from("share_proofs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Sends a proof as the signed-in user. The one-pending index turns a
 * second one into a unique violation (23505), which callers treat as
 * "already waiting". */
export async function insertShareProof(
  supabase: SupabaseClient<Database>,
  row: { userId: string; mediaId: string; link: string | null },
): Promise<ShareProof> {
  const { data, error } = await supabase
    .from("share_proofs")
    .insert({ user_id: row.userId, media_id: row.mediaId, link: row.link })
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Admin: proofs waiting for review, oldest first. */
export async function listPendingShareProofs(supabase: SupabaseClient<Database>): Promise<ShareProof[]> {
  const { data, error } = await supabase
    .from("share_proofs")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data;
}

/** Admin: settles a waiting proof. True only for the review that got
 * there first, so a double tap can't pay or notify twice. */
export async function reviewShareProof(
  supabase: SupabaseClient<Database>,
  proofId: string,
  review: { status: "approved" | "rejected"; reviewerId: string },
): Promise<ShareProof | null> {
  const { data, error } = await supabase
    .from("share_proofs")
    .update({ status: review.status, reviewed_by: review.reviewerId, reviewed_at: new Date().toISOString() })
    .eq("id", proofId)
    .eq("status", "pending")
    .select("*");
  if (error) throw error;
  return data[0] ?? null;
}
