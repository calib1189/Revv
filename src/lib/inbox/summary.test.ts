import { describe, expect, it } from "vitest";
import { byLatestActivity, conversationStatus, summarizeNotifications } from "./summary";

const n = (kind: string, read: boolean, actor: string | null = "a", at = "2026-11-17T10:00:00Z") => ({
  kind,
  read_at: read ? at : null,
  actor_id: actor,
  created_at: at,
});

describe("summarizeNotifications", () => {
  it("splits people's activity from system notices, newest first", () => {
    const s = summarizeNotifications([
      n("comment_reply", false, "a", "2026-11-17T12:00:00Z"),
      n("ad_approved", true, null, "2026-11-17T11:00:00Z"),
      n("like", false, "b", "2026-11-17T10:00:00Z"),
      n("vehicle_verified", false, null, "2026-11-17T09:00:00Z"),
    ]);
    expect(s.activity.latest?.kind).toBe("comment_reply");
    expect(s.activity.unread).toBe(2);
    expect(s.system.latest?.kind).toBe("ad_approved");
    expect(s.system.unread).toBe(1);
  });

  it("is empty with no notifications", () => {
    const s = summarizeNotifications([]);
    expect(s.activity).toEqual({ latest: null, unread: 0 });
    expect(s.system).toEqual({ latest: null, unread: 0 });
  });
});

describe("conversationStatus", () => {
  const me = "me";
  it("shows their message, unread", () => {
    expect(conversationStatus({ sender_id: "them", body: "yo", read_at: null }, me)).toEqual({ text: "yo", unread: true, mine: false });
  });
  it("shows their message, read", () => {
    expect(conversationStatus({ sender_id: "them", body: "yo", read_at: "x" }, me)).toEqual({ text: "yo", unread: false, mine: false });
  });
  it("says Seen once they've read mine", () => {
    expect(conversationStatus({ sender_id: me, body: "yo", read_at: "x" }, me)).toEqual({ text: "Seen", unread: false, mine: true });
  });
  it("says Sent while mine is unread", () => {
    expect(conversationStatus({ sender_id: me, body: "yo", read_at: null }, me)).toEqual({ text: "Sent", unread: false, mine: true });
  });
  it("says Sent a photo or Sent a voice message for their attachments", () => {
    expect(conversationStatus({ sender_id: "them", body: "", attachment_kind: "image", read_at: null }, me).text).toBe("Sent a photo");
    expect(conversationStatus({ sender_id: "them", body: "", attachment_kind: "audio", read_at: null }, me).text).toBe("Sent a voice message");
  });

  it("says Sent a GIF for their GIF", () => {
    expect(conversationStatus({ sender_id: "them", body: "", gif_id: "abc", read_at: null }, me)).toEqual({ text: "Sent a GIF", unread: true, mine: false });
  });
  it("handles a conversation with no messages", () => {
    expect(conversationStatus(undefined, me)).toEqual({ text: "Say hi", unread: false, mine: false });
  });
});

describe("byLatestActivity", () => {
  const row = (id: string, created: string, last?: string) => ({
    id,
    conversation: { created_at: created },
    last: last ? { created_at: last } : undefined,
  });

  it("puts the chat with the newest message on top, not the newest chat", () => {
    const sorted = byLatestActivity([
      row("new-chat-old-message", "2026-12-04T10:00:00Z", "2026-12-04T10:00:00Z"),
      row("old-chat-just-replied", "2026-11-01T00:00:00Z", "2026-12-04T12:00:00Z"),
      row("empty", "2026-12-04T11:00:00Z"),
    ]);
    expect(sorted.map((r) => r.id)).toEqual(["old-chat-just-replied", "empty", "new-chat-old-message"]);
  });
});
