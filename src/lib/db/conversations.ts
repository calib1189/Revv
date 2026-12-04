import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type Conversation = Database["public"]["Tables"]["conversations"]["Row"];

/** conversations.user_a_id must be the smaller uuid — normalize here so
 * callers never have to think about ordering. */
function orderPair(userId: string, otherUserId: string): [string, string] {
  return userId < otherUserId ? [userId, otherUserId] : [otherUserId, userId];
}

export async function getConversationById(
  supabase: SupabaseClient<Database>,
  conversationId: string,
): Promise<Conversation | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getConversationBetween(
  supabase: SupabaseClient<Database>,
  userId: string,
  otherUserId: string,
): Promise<Conversation | null> {
  const [userAId, userBId] = orderPair(userId, otherUserId);
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("user_a_id", userAId)
    .eq("user_b_id", userBId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getOrCreateConversation(
  supabase: SupabaseClient<Database>,
  userId: string,
  otherUserId: string,
): Promise<Conversation> {
  const existing = await getConversationBetween(supabase, userId, otherUserId);
  if (existing) return existing;

  const [userAId, userBId] = orderPair(userId, otherUserId);
  const { data, error } = await supabase
    .from("conversations")
    .insert({ user_a_id: userAId, user_b_id: userBId })
    .select("*")
    .single();

  if (error) throw error;
  return data;
}

export async function listConversationsForUser(
  supabase: SupabaseClient<Database>,
  userId: string,
): Promise<Conversation[]> {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .or(`user_a_id.eq.${userId},user_b_id.eq.${userId}`)
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data;
}

export function otherParticipant(
  conversation: Conversation,
  userId: string,
): string {
  return conversation.user_a_id === userId
    ? conversation.user_b_id
    : conversation.user_a_id;
}

/** Everyone this user has actually talked to: the other side of each of
 * their conversations that holds at least one message. Server-only, with
 * the service-role client (the admin founder DM). */
export async function listTalkedToUserIds(
  service: SupabaseClient<Database>,
  userId: string,
): Promise<Set<string>> {
  const conversations = await listConversationsForUser(service, userId);
  if (conversations.length === 0) return new Set();
  const withMessages = new Set<string>();
  const ids = conversations.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await service
      .from("messages")
      .select("conversation_id")
      .in("conversation_id", ids.slice(i, i + 200));
    if (error) throw error;
    for (const row of data) withMessages.add(row.conversation_id);
  }
  return new Set(
    conversations.filter((c) => withMessages.has(c.id)).map((c) => otherParticipant(c, userId)),
  );
}

/** One conversation between this user and each of the others, creating
 * the missing ones; keyed by the other user. Server-only, with the
 * service-role client: callers must already have ruled out blocks, which
 * RLS would otherwise check. */
export async function ensureConversationsWith(
  service: SupabaseClient<Database>,
  userId: string,
  otherUserIds: string[],
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  for (let i = 0; i < otherUserIds.length; i += 200) {
    const pairs = otherUserIds.slice(i, i + 200).map((other) => {
      const [userAId, userBId] = orderPair(userId, other);
      return { user_a_id: userAId, user_b_id: userBId };
    });
    const { error } = await service
      .from("conversations")
      .upsert(pairs, { onConflict: "user_a_id,user_b_id", ignoreDuplicates: true });
    if (error) throw error;
  }
  for (const conversation of await listConversationsForUser(service, userId)) {
    result.set(otherParticipant(conversation, userId), conversation.id);
  }
  return result;
}
