/** A photo or voice note on a DM (migration 0149). The file lives in the
 * private dm-media bucket at <conversation>/<sender>/<random>.<ext>. */
export type MessageAttachment =
  | { kind: "image"; path: string; width: number; height: number }
  | { kind: "audio"; path: string; durationMs: number };

export const DM_MEDIA_BUCKET = "dm-media";
/** Voice notes stop recording here, like Instagram's one-minute cap. */
export const MAX_VOICE_NOTE_MS = 60_000;
/** A tap on the mic isn't a voice note. */
export const MIN_VOICE_NOTE_MS = 700;

const PATH_TAIL = /^[A-Za-z0-9-]{1,64}\.(jpg|jpeg|png|webp|m4a|mp4|webm|mp3|aac)$/;

function toInt(value: FormDataEntryValue | null | undefined): number | null {
  if (typeof value !== "string" || !/^\d{1,7}$/.test(value)) return null;
  return Number(value);
}

/** The attachment a send form carries, checked against the conversation
 * and sender it must belong to: null when there's none, "invalid" when
 * it's malformed or points anywhere else. The database repeats the path
 * rule (0149), this just gives a clean error first. */
export function parseAttachmentFromForm(
  formData: { get(name: string): FormDataEntryValue | null },
  conversationId: string,
  senderId: string,
): MessageAttachment | null | "invalid" {
  const kind = formData.get("attachment_kind");
  const path = formData.get("attachment_path");
  if (kind === null && path === null) return null;
  if (typeof path !== "string") return "invalid";
  const prefix = `${conversationId}/${senderId}/`;
  if (!path.startsWith(prefix) || !PATH_TAIL.test(path.slice(prefix.length))) return "invalid";

  if (kind === "image") {
    const width = toInt(formData.get("attachment_width"));
    const height = toInt(formData.get("attachment_height"));
    if (!width || !height || width > 10_000 || height > 10_000) return "invalid";
    return { kind: "image", path, width, height };
  }
  if (kind === "audio") {
    const durationMs = toInt(formData.get("attachment_duration_ms"));
    if (!durationMs || durationMs > MAX_VOICE_NOTE_MS + 5_000) return "invalid";
    return { kind: "audio", path, durationMs };
  }
  return "invalid";
}

/** The attachment on a stored message row, if it has one. Columns are
 * optional so rows read before 0149 is applied just have none. */
export function attachmentFromRow(row: {
  attachment_kind?: string | null;
  attachment_path?: string | null;
  attachment_width?: number | null;
  attachment_height?: number | null;
  attachment_duration_ms?: number | null;
}): MessageAttachment | null {
  if (!row.attachment_path) return null;
  if (row.attachment_kind === "image" && row.attachment_width && row.attachment_height) {
    return { kind: "image", path: row.attachment_path, width: row.attachment_width, height: row.attachment_height };
  }
  if (row.attachment_kind === "audio" && row.attachment_duration_ms) {
    return { kind: "audio", path: row.attachment_path, durationMs: row.attachment_duration_ms };
  }
  return null;
}

/** What to record a voice note as. MP4/AAC first: it plays everywhere,
 * iPhones included; Chrome records it too since 2024. WebM/Opus is the
 * fallback for browsers that can't. Null when nothing works. */
export function pickVoiceNoteFormat(
  isTypeSupported: (type: string) => boolean,
): { mimeType: string; contentType: string; extension: string } | null {
  const candidates = [
    { mimeType: "audio/mp4", contentType: "audio/mp4", extension: "m4a" },
    { mimeType: "audio/webm;codecs=opus", contentType: "audio/webm", extension: "webm" },
    { mimeType: "audio/webm", contentType: "audio/webm", extension: "webm" },
  ];
  return candidates.find((c) => isTypeSupported(c.mimeType)) ?? null;
}

/** 0:07, 1:00. */
export function formatVoiceDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** The inbox line and push text for a message that isn't plain text. */
export function attachmentLabel(kind: string | null | undefined): string | null {
  if (kind === "image") return "Sent a photo";
  if (kind === "audio") return "Sent a voice message";
  return null;
}
