/** Which clip a car plays in Build Battles instead of its photo.
 *
 * `vehicles.battle_media_id` (0151) holds the owner's pick: a video they
 * posted with the car, or the cover photo for "photo only". Unset (or
 * before 0151 has run) means the car's latest video post, if any. A pick
 * that no longer exists (the post was deleted) falls back the same way. */
export interface BattleVideoInput {
  battleMediaId: string | null | undefined;
  heroMediaId: string | null;
  /** The car's video posts' media, any order. */
  videos: { mediaId: string; createdAt: string }[];
}

function latest(videos: BattleVideoInput["videos"]): string | null {
  let best: { mediaId: string; createdAt: string } | null = null;
  for (const v of videos) if (!best || v.createdAt > best.createdAt) best = v;
  return best?.mediaId ?? null;
}

/** The media id to play, or null for the photo. */
export function pickBattleVideo({ battleMediaId, heroMediaId, videos }: BattleVideoInput): string | null {
  if (battleMediaId) {
    if (videos.some((v) => v.mediaId === battleMediaId)) return battleMediaId;
    if (battleMediaId === heroMediaId) return null;
  }
  return latest(videos);
}

/** The picker's selected option: "auto" (latest video), "photo", or a
 * video's media id. */
export function battleVideoChoice({ battleMediaId, heroMediaId, videos }: BattleVideoInput): string {
  if (!battleMediaId) return "auto";
  if (videos.some((v) => v.mediaId === battleMediaId)) return battleMediaId;
  if (battleMediaId === heroMediaId) return "photo";
  return "auto";
}
