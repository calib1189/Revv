"use client";

import { useEffect } from "react";
import { markConversationReadAction } from "@/features/messages/actions";

/** Marks the thread read once it's on screen, and again whenever a newer
 * unread message from them arrives (latestMessageId changes). Best-effort:
 * a failure just leaves the unread dot for next time. */
export function MarkReadOnView({ conversationId, latestMessageId }: { conversationId: string; latestMessageId: string }) {
  useEffect(() => {
    markConversationReadAction(conversationId).catch(() => {});
  }, [conversationId, latestMessageId]);

  return null;
}
