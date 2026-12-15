import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { GifRef } from "@/lib/gifs";
import { DM_MEDIA_BUCKET, type MessageAttachment } from "@/lib/messages/attachment";

export type Message = Database["public"]["Tables"]["messages"]["Row"];

/** A thread's newest messages, oldest first. Read newest-first and
 * capped: PostgREST stops at 1000 rows, so an ascending read of a long
 * thread returned its oldest 1000 and silently dropped the latest ones. */
export const THREAD_MESSAGE_LIMIT = 500;

export async function listMessages(
  supabase: SupabaseClient<Database>,
  conversationId: string,
): Promise<Message[]> {
  const { data, error } = await supabase
    .from("messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(THREAD_MESSAGE_LIMIT);

  if (error) throw error;
  return data.reverse();
}

export async function sendMessage(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  senderId: string,
  body: string,
  /** A GIF message has an empty body (migration 0130). */
  gif: GifRef | null = null,
  /** So does a photo or voice note (0149). */
  attachment: MessageAttachment | null = null,
): Promise<Message> {
  const { data, error } = await supabase
    .from("messages")
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      body: gif || attachment ? "" : body,
      // Only named when there is a GIF, so text messages don't depend on
      // migration 0130 having been applied.
      ...(gif ? { gif_id: gif.id, gif_width: gif.width, gif_height: gif.height } : {}),
      // Likewise only named for an attachment, so text keeps working
      // before 0149 is applied.
      ...(attachment?.kind === "image"
        ? {
            attachment_kind: "image" as const,
            attachment_path: attachment.path,
            attachment_width: attachment.width,
            attachment_height: attachment.height,
          }
        : attachment?.kind === "audio"
          ? { attachment_kind: "audio" as const, attachment_path: attachment.path, attachment_duration_ms: attachment.durationMs }
          : {}),
    })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function markConversationRead(
  supabase: SupabaseClient<Database>,
  conversationId: string,
  userId: string,
): Promise<void> {
  const { error } = await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", userId)
    .is("read_at", null);

  if (error) throw error;
}

export async function getLastMessageForConversations(
  supabase: SupabaseClient<Database>,
  conversationIds: string[],
): Promise<Map<string, Message>> {
  const result = new Map<string, Message>();
  if (conversationIds.length === 0) return result;

  // This used to read every message of every conversation to pick out
  // the newest of each: all of a user's DM history on every inbox load,
  // and past 1000 rows the cut-off left older chats with no last message.
  // Now one capped read covers the active chats, and any chat it missed
  // gets its own newest message. Ids go in chunks so the URL stays short.
  for (let i = 0; i < conversationIds.length; i += ID_CHUNK) {
    const chunk = conversationIds.slice(i, i + ID_CHUNK);
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .in("conversation_id", chunk)
      .order("created_at", { ascending: false })
      .limit(RECENT_MESSAGES);
    if (error) throw error;
    for (const message of data) {
      if (!result.has(message.conversation_id)) result.set(message.conversation_id, message);
    }
  }

  const missing = conversationIds.filter((id) => !result.has(id));
  for (let i = 0; i < missing.length; i += PARALLEL_LOOKUPS) {
    const found = await Promise.all(
      missing.slice(i, i + PARALLEL_LOOKUPS).map(async (id) => {
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        return data;
      }),
    );
    for (const message of found) if (message) result.set(message.conversation_id, message);
  }
  return result;
}

/** Conversation ids per request: ~37 characters each in the URL. */
const ID_CHUNK = 150;
/** Newest messages read across a chunk of chats before falling back to
 * one read per remaining chat. */
const RECENT_MESSAGES = 300;
const PARALLEL_LOOKUPS = 12;

/** Unread messages across all of a user's conversations, in one query.
 * RLS only lets a user read messages in conversations they're part of,
 * so no conversation list is needed first: that saved round trip is on
 * every page load (the header's badge). */
export async function getUnreadMessageCountForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<number> {
  const { count, error } = await supabase
    .from("messages")
    .select("*", { count: "exact", head: true })
    .neq("sender_id", userId)
    .is("read_at", null);

  if (error) throw error;
  return count ?? 0;
}

/** Many text messages at once, in chunks. Server-only, with the
 * service-role client (the admin founder DM), so the per-user message
 * rate limit in RLS doesn't stop it partway. */
export async function insertTextMessages(
  service: SupabaseClient<Database>,
  rows: { conversationId: string; senderId: string; body: string }[],
): Promise<void> {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await service.from("messages").insert(
      rows.slice(i, i + 200).map((r) => ({
        conversation_id: r.conversationId,
        sender_id: r.senderId,
        body: r.body,
      })),
    );
    if (error) throw error;
  }
}

/** Short-lived links to DM photos and voice notes, made with the
 * viewer's own session: storage only signs files the dm-media policies
 * (0149) let them read, i.e. ones from their own conversations. A path
 * that can't be signed is just left out. */
export async function signAttachmentUrls(
  supabase: SupabaseClient<Database>,
  paths: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (paths.length === 0) return result;
  const { data, error } = await supabase.storage.from(DM_MEDIA_BUCKET).createSignedUrls(paths, 6 * 60 * 60);
  if (error || !data) return result;
  for (const item of data) {
    if (item.path && item.signedUrl) result.set(item.path, item.signedUrl);
  }
  return result;
}
