import { createHash } from "node:crypto";

/** What a rating was judged on: the exact photos sent and the build
 * summary text the AI read (vehicle facts and mods). Two ratings with the
 * same fingerprint judged the same build. */
export function ratingInputFingerprint(input: { photoUrls: string[]; summary: string; kind: string }): string {
  const canonical = JSON.stringify({
    photos: [...input.photoUrls].sort(),
    summary: input.summary,
    kind: input.kind,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

/** Whether a re-rate keeps the saved score instead of the new one: only
 * when nothing about the build changed since that score and the new
 * result came back lower. Then the drop is the AI's own wobble on the
 * same build, not a judgment of anything new, so the owner keeps what
 * they had. A changed build (new photos, new mods) always takes the new
 * score, up or down. A saved score with no fingerprint (rated before
 * fingerprints existed) can't be compared, so the new score counts. */
export function shouldHoldScore(args: {
  savedScore: number | null;
  savedFingerprint: string | null;
  newScore: number;
  fingerprint: string;
}): boolean {
  if (args.savedScore == null || args.savedFingerprint == null) return false;
  if (args.savedFingerprint !== args.fingerprint) return false;
  return args.newScore < args.savedScore;
}
