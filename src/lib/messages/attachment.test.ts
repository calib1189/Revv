import { describe, expect, it } from "vitest";
import {
  attachmentFromRow,
  attachmentLabel,
  formatVoiceDuration,
  parseAttachmentFromForm,
  pickVoiceNoteFormat,
} from "./attachment";

const C = "11111111-1111-1111-1111-111111111111";
const ME = "22222222-2222-2222-2222-222222222222";
const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
};

describe("parseAttachmentFromForm", () => {
  it("is null when there's no attachment", () => {
    expect(parseAttachmentFromForm(form({ body: "hi" }), C, ME)).toBeNull();
  });

  it("reads a photo in this conversation under my id", () => {
    const fd = form({ attachment_kind: "image", attachment_path: `${C}/${ME}/abc-123.jpg`, attachment_width: "1200", attachment_height: "1600" });
    expect(parseAttachmentFromForm(fd, C, ME)).toEqual({ kind: "image", path: `${C}/${ME}/abc-123.jpg`, width: 1200, height: 1600 });
  });

  it("reads a voice note", () => {
    const fd = form({ attachment_kind: "audio", attachment_path: `${C}/${ME}/abc.m4a`, attachment_duration_ms: "7400" });
    expect(parseAttachmentFromForm(fd, C, ME)).toEqual({ kind: "audio", path: `${C}/${ME}/abc.m4a`, durationMs: 7400 });
  });

  it("refuses a file from another conversation, another sender, or a path escape", () => {
    const other = "33333333-3333-3333-3333-333333333333";
    for (const path of [`${other}/${ME}/a.jpg`, `${C}/${other}/a.jpg`, `${C}/${ME}/../x/a.jpg`, `${C}/${ME}/a.exe`]) {
      const fd = form({ attachment_kind: "image", attachment_path: path, attachment_width: "10", attachment_height: "10" });
      expect(parseAttachmentFromForm(fd, C, ME)).toBe("invalid");
    }
  });

  it("refuses missing sizes, overlong voice notes and unknown kinds", () => {
    expect(parseAttachmentFromForm(form({ attachment_kind: "image", attachment_path: `${C}/${ME}/a.jpg` }), C, ME)).toBe("invalid");
    expect(
      parseAttachmentFromForm(form({ attachment_kind: "audio", attachment_path: `${C}/${ME}/a.m4a`, attachment_duration_ms: "600000" }), C, ME),
    ).toBe("invalid");
    expect(parseAttachmentFromForm(form({ attachment_kind: "video", attachment_path: `${C}/${ME}/a.mp4` }), C, ME)).toBe("invalid");
  });
});

describe("attachmentFromRow", () => {
  it("has none on a row from before 0149", () => {
    expect(attachmentFromRow({})).toBeNull();
  });
  it("reads photos and voice notes", () => {
    expect(attachmentFromRow({ attachment_kind: "image", attachment_path: "p", attachment_width: 3, attachment_height: 4 })).toEqual({
      kind: "image",
      path: "p",
      width: 3,
      height: 4,
    });
    expect(attachmentFromRow({ attachment_kind: "audio", attachment_path: "p", attachment_duration_ms: 900 })).toEqual({
      kind: "audio",
      path: "p",
      durationMs: 900,
    });
  });
});

describe("pickVoiceNoteFormat", () => {
  it("prefers MP4, which plays on every phone", () => {
    expect(pickVoiceNoteFormat(() => true)?.extension).toBe("m4a");
  });
  it("falls back to WebM/Opus, then gives up", () => {
    expect(pickVoiceNoteFormat((t) => t.startsWith("audio/webm"))).toEqual({
      mimeType: "audio/webm;codecs=opus",
      contentType: "audio/webm",
      extension: "webm",
    });
    expect(pickVoiceNoteFormat(() => false)).toBeNull();
  });
});

describe("formatVoiceDuration and attachmentLabel", () => {
  it("formats like a voice memo", () => {
    expect(formatVoiceDuration(7400)).toBe("0:07");
    expect(formatVoiceDuration(60_000)).toBe("1:00");
  });
  it("labels photos and voice notes", () => {
    expect(attachmentLabel("image")).toBe("Sent a photo");
    expect(attachmentLabel("audio")).toBe("Sent a voice message");
    expect(attachmentLabel(null)).toBeNull();
  });
});
