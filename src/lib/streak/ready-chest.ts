import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getUnopenedStreakChest } from "@/lib/db/streak-chests";
import { getProfileByUserId } from "@/lib/db/profiles";
import { getMediaByIds, publicMediaUrl } from "@/lib/db/media";

/** An earned garage waiting to be opened, with who you are for the
 * reveal's preview of a cosmetic on you. */
export interface ReadyChest {
  chestDate: string;
  username: string;
  avatarUrl: string | null;
}

/** Your unopened garage, if any. Null without one, or before chests
 * exist (0132). Never throws. */
export async function loadReadyChest(supabase: SupabaseClient<Database>, userId: string): Promise<ReadyChest | null> {
  try {
    const chest = await getUnopenedStreakChest(supabase, userId);
    if (!chest) return null;
    const profile = await getProfileByUserId(supabase, userId);
    if (!profile) return null;
    const avatar = profile.avatar_media_id ? (await getMediaByIds(supabase, [profile.avatar_media_id]))[0] : null;
    return {
      chestDate: chest.chestDate,
      username: profile.username,
      avatarUrl: avatar ? publicMediaUrl(supabase, avatar.storage_path) : null,
    };
  } catch {
    return null;
  }
}
