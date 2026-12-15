import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getProfilesByIds, type Profile } from "@/lib/db/profiles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";

/** Ids per request: each uuid is ~37 characters of URL, and a few hundred
 * in one `in` filter makes the request too long to send. */
const CHUNK = 150;

async function inChunks<T>(ids: string[], read: (chunk: string[]) => Promise<T[]>): Promise<T[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += CHUNK) chunks.push(ids.slice(i, i + CHUNK));
  return (await Promise.all(chunks.map(read))).flat();
}

/** The profiles for a list of people, in the order given, with each one's
 * avatar URL (Friends, a profile's Followers / Following). Avatars are
 * best-effort: a missing one falls back to the initial. */
export async function loadPeople(
  supabase: SupabaseClient<Database>,
  ids: string[],
): Promise<{ people: Profile[]; avatarUrlById: Record<string, string | null> }> {
  const unique = [...new Set(ids)];
  const profiles = await inChunks(unique, (chunk) => getProfilesByIds(supabase, chunk));
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const people = unique.map((id) => byId.get(id)).filter((p): p is Profile => Boolean(p));

  const mediaIds = people.map((p) => p.avatar_media_id).filter((id): id is string => Boolean(id));
  const media = await inChunks(mediaIds, (chunk) => getMediaByIds(supabase, chunk)).catch(() => []);
  const urlByMediaId = new Map(media.map((m) => [m.id, publicMediaUrl(supabase, m.storage_path)]));
  const avatarUrlById = Object.fromEntries(
    people.map((p) => [p.id, p.avatar_media_id ? (urlByMediaId.get(p.avatar_media_id) ?? null) : null]),
  );
  return { people, avatarUrlById };
}
