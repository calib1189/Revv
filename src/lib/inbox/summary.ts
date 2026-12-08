import { SYSTEM_NOTIFICATION_KINDS } from "@/lib/notifications/verbs";
import { attachmentLabel } from "@/lib/messages/attachment";

interface NotificationLike {
  kind: string;
  read_at: string | null;
  actor_id: string | null;
  created_at: string;
}

export interface NotificationBucket<T> {
  latest: T | null;
  unread: number;
}

/** The inbox's two pinned rows: activity from people (likes, comments,
 * follows…) and system notices (approvals, verification), each with its
 * newest item and unread count. Input newest first, as listed. */
export function summarizeNotifications<T extends NotificationLike>(items: T[]): { activity: NotificationBucket<T>; system: NotificationBucket<T> } {
  const activity: NotificationBucket<T> = { latest: null, unread: 0 };
  const system: NotificationBucket<T> = { latest: null, unread: 0 };
  for (const item of items) {
    const bucket = SYSTEM_NOTIFICATION_KINDS.has(item.kind) ? system : activity;
    bucket.latest ??= item;
    if (!item.read_at) bucket.unread++;
  }
  return { activity, system };
}

/** A conversation's second line: their last message, or for mine
 * "Seen" once they've read it and "Sent" until then. */
export function conversationStatus(
  last:
    | { sender_id: string; body: string; gif_id?: string | null; attachment_kind?: string | null; read_at: string | null }
    | undefined,
  viewerId: string,
): { text: string; unread: boolean; mine: boolean } {
  if (!last) return { text: "Say hi", unread: false, mine: false };
  if (last.sender_id === viewerId) return { text: last.read_at ? "Seen" : "Sent", unread: false, mine: true };
  const text = last.gif_id ? "Sent a GIF" : (attachmentLabel(last.attachment_kind) ?? last.body);
  return { text, unread: !last.read_at, mine: false };
}

/** Conversations in inbox order: the one with the latest message on top,
 * whoever sent it, so a reply or a text you just sent brings that chat
 * to the top. A conversation with no messages yet goes by when it was
 * started. */
export function byLatestActivity<T extends { conversation: { created_at: string }; last?: { created_at: string } | undefined }>(
  rows: T[],
): T[] {
  const at = (row: T) => Date.parse(row.last?.created_at ?? row.conversation.created_at);
  return [...rows].sort((a, b) => at(b) - at(a));
}
