/** Decides whether a video is worth re-encoding before it's posted, and
 * at what size and bitrate.
 *
 * Every view of a post streams the whole file from Supabase Storage, and
 * that bandwidth is the main thing that runs past the plan's quota. Raw
 * phone clips and MediaRecorder exports often land at 8-16 Mbps, which is
 * far more than a phone screen needs. Instagram Reels plays 1080p at
 * roughly 3-5 Mbps.
 *
 * The rules aim to save bandwidth without a visible loss in quality:
 * - Resolution is only reduced above 1080 on the short side (4K), never
 *   below it.
 * - The bitrate target is generous for a phone screen.
 * - Clips already near or under the cap are left alone. Re-encoding them
 *   would only cost quality and the poster's time. */

/** Short-side ceiling. 1080p is what phones display at full sharpness. */
const MAX_SHORT_SIDE = 1080;
/** Only re-encode when the file is this far over the cap. */
const OVER_CAP_FACTOR = 1.3;
/** Audio stays AAC at this bitrate. */
export const FEED_AUDIO_BITRATE = 128_000;

/** About 6 Mbps at 1080x1920 and about 3.5 Mbps at 720x1280. Set a step
 * above Instagram's because a phone's hardware encoder, which does the
 * encode, needs more bits than x264 for the same picture. At 5 Mbps,
 * asphalt grain visibly softened in testing. */
export function feedVideoMaxBitrate(width: number, height: number): number {
  return Math.round(1_500_000 + width * height * 2.2);
}

/** The most Supabase Storage takes in one file (the project's global
 * limit, 50 MB on the Free plan). A bigger upload is refused outright. */
export const MAX_UPLOAD_VIDEO_BYTES = 50 * 1024 * 1024;
/** What a re-encode aims under, leaving room for the MP4 container and
 * an encoder that overshoots its target a little. */
const UPLOAD_TARGET_BYTES = 44 * 1024 * 1024;
/** Never below this, however long the clip (3 min still gets ~1.9 Mbps). */
const MIN_VIDEO_BITRATE = 1_200_000;

/** The bitrate, lowered just enough for a clip this long to fit in one
 * upload. Short clips keep the full bitrate; only long ones give a little
 * quality up, which is the difference between posting and not. */
export function fitBitrateToUpload(bitrate: number, durationMs: number): number {
  if (!(durationMs > 0)) return bitrate;
  const fits = (UPLOAD_TARGET_BYTES * 8) / (durationMs / 1000) - FEED_AUDIO_BITRATE;
  return Math.round(Math.max(MIN_VIDEO_BITRATE, Math.min(bitrate, fits)));
}

export interface FeedVideoPlan {
  width: number;
  height: number;
  /** Video bitrate target in bits per second. */
  maxBitrate: number;
}

function even(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

export function planFeedVideo(source: {
  width: number;
  height: number;
  durationMs: number;
  bytes: number;
}): FeedVideoPlan | null {
  const { width, height, durationMs, bytes } = source;
  if (!(width > 0 && height > 0 && durationMs > 0 && bytes > 0)) return null;

  const shortSide = Math.min(width, height);
  const scale = Math.min(1, MAX_SHORT_SIDE / shortSide);
  const outWidth = scale < 1 ? even(width * scale) : even(width);
  const outHeight = scale < 1 ? even(height * scale) : even(height);
  const maxBitrate = fitBitrateToUpload(feedVideoMaxBitrate(outWidth, outHeight), durationMs);

  const bitrate = (bytes * 8) / (durationMs / 1000);
  const oversized = scale < 1;
  const overCap = bitrate > (maxBitrate + FEED_AUDIO_BITRATE) * OVER_CAP_FACTOR;
  const tooBigToUpload = bytes > UPLOAD_TARGET_BYTES;
  if (!oversized && !overCap && !tooBigToUpload) return null;

  return { width: outWidth, height: outHeight, maxBitrate };
}

/** A re-encode that barely shrinks the file isn't worth its quality cost. */
export function isWorthKeeping(originalBytes: number, shrunkBytes: number): boolean {
  if (!(shrunkBytes > 0)) return false;
  // Any shrink that makes an unpostable clip postable is worth it.
  if (originalBytes > MAX_UPLOAD_VIDEO_BYTES && shrunkBytes <= MAX_UPLOAD_VIDEO_BYTES) return true;
  return shrunkBytes <= originalBytes * 0.85;
}
