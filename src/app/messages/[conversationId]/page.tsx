import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getConversationBetween, otherParticipant } from "@/lib/db/conversations";
import { listMessages, signAttachmentUrls } from "@/lib/db/messages";
import { attachmentFromRow } from "@/lib/messages/attachment";
import { getProfileByUserId } from "@/lib/db/profiles";
import { MessageForm } from "@/features/messages/message-form";
import { ConversationScreen } from "@/features/messages/conversation-screen";
import { MarkReadOnView } from "@/features/messages/mark-read-on-view";
import { getMediaById, publicMediaUrl } from "@/lib/db/media";
import { getReactionSummaries } from "@/lib/db/reactions";
import type { ReactionSummary } from "@/lib/reactions";
import { MessageThread, ThreadHeader } from "@/features/messages/message-thread";

const REACTION_CHUNK = 150;

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=/messages/${conversationId}`);

  const supabase = await createClient();

  // RLS already scopes conversations to participants; fetch by id via
  // messages/conversations join isn't needed — select by id directly.
  const { data: conversation, error: conversationError } = await supabase
    .from("conversations")
    .select("*")
    .eq("id", conversationId)
    .maybeSingle();
  if (conversationError) throw conversationError;
  if (!conversation) notFound();

  const otherUserId = otherParticipant(conversation, user.id);
  const [otherProfile, messages] = await Promise.all([
    getProfileByUserId(supabase, otherUserId),
    listMessages(supabase, conversationId),
  ]);

  // Defense in depth: getConversationBetween re-derives the pair from
  // RLS-scoped rows, confirming this user really is a participant.
  const verified = await getConversationBetween(supabase, user.id, otherUserId);
  if (!verified || verified.id !== conversationId) notFound();

  const avatarMedia = otherProfile?.avatar_media_id
    ? await getMediaById(supabase, otherProfile.avatar_media_id).catch(() => null)
    : null;
  const avatarUrl = avatarMedia ? publicMediaUrl(supabase, avatarMedia.storage_path) : null;
  // Best-effort: messages still show if reactions can't load. Read in
  // chunks: one request naming hundreds of message ids is too long a URL.
  const reactions = new Map<string, ReactionSummary>();
  const messageIds = messages.map((m) => m.id);
  const reactionChunks = await Promise.all(
    Array.from({ length: Math.ceil(messageIds.length / REACTION_CHUNK) }, (_, i) =>
      getReactionSummaries(supabase, "message", messageIds.slice(i * REACTION_CHUNK, (i + 1) * REACTION_CHUNK), user.id).catch(
        () => new Map<string, ReactionSummary>(),
      ),
    ),
  );
  for (const chunk of reactionChunks) for (const [id, summary] of chunk) reactions.set(id, summary);
  // Only an unread message from them needs marking read; an already-read
  // thread opens without the extra write and re-render.
  const latestUnreadFromThem = [...messages].reverse().find((m) => m.sender_id !== user.id && !m.read_at)?.id ?? null;
  const username = otherProfile?.username ?? "unknown";
  // Photos and voice notes sit in a private bucket; signed with this
  // viewer's session, which storage only allows for their own chats.
  const attachmentUrls = await signAttachmentUrls(
    supabase,
    messages.flatMap((m) => {
      const a = attachmentFromRow(m);
      return a ? [a.path] : [];
    }),
  ).catch(() => new Map<string, string>());

  const person = {
    username,
    displayName: otherProfile?.display_name ?? null,
    avatarUrl,
    isVerified: Boolean(otherProfile?.is_verified),
  };

  return (
    <ConversationScreen
      composer={<MessageForm conversationId={conversationId} userId={user.id} />}
      header={<ThreadHeader person={person} />}
    >
      {latestUnreadFromThem && <MarkReadOnView conversationId={conversationId} latestMessageId={latestUnreadFromThem} />}
      <MessageThread
        messages={messages}
        viewerId={user.id}
        person={person}
        reactions={reactions}
        attachmentUrls={attachmentUrls}
      />
    </ConversationScreen>
  );
}
