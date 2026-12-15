import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getConversationBetween, otherParticipant } from "@/lib/db/conversations";
import { listMessages, signAttachmentUrls } from "@/lib/db/messages";
import { attachmentFromRow } from "@/lib/messages/attachment";
import { DmPhoto } from "@/features/messages/dm-photo";
import { VoiceNotePlayer } from "@/features/messages/voice-note-player";
import { getProfileByUserId } from "@/lib/db/profiles";
import { Avatar } from "@/features/feed/avatar";
import { MessageForm } from "@/features/messages/message-form";
import { ConversationScreen } from "@/features/messages/conversation-screen";
import { MarkReadOnView } from "@/features/messages/mark-read-on-view";
import { relativeTime } from "@/lib/format/relative-time";
import { getMediaById, publicMediaUrl } from "@/lib/db/media";
import { BackIcon } from "@/components/ui/icons";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { ReactableMessage } from "@/features/reactions/reactable-message";
import { GifImage } from "@/features/gifs/gif-image";
import { gifFromRow } from "@/lib/gifs";
import { getReactionSummaries } from "@/lib/db/reactions";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/reactions";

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

  return (
    <ConversationScreen
      composer={<MessageForm conversationId={conversationId} userId={user.id} />}
      header={
        /* Instagram-style header: back on the left, then the other
            person's photo and name in a row, tapping through to their
            profile. */
        <div className="flex items-center gap-1 px-2 py-2">
          <Link
            href="/messages"
            data-own-nav=""
            aria-label="Back to inbox"
            className="pressable flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full text-foreground"
          >
            <BackIcon className="h-[1.375rem] w-[1.375rem]" />
          </Link>
          <Link href={`/u/${username}`} className="flex min-w-0 flex-1 items-center gap-2.5 active:opacity-70">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-9 w-9 flex-shrink-0 text-sm" />
            <span className="flex min-w-0 flex-col">
              <span className="flex items-center gap-1 text-[0.9375rem] font-semibold leading-tight">
                <span className="truncate">{otherProfile?.display_name || username}</span>
                {otherProfile?.is_verified && <VerifiedBadge className="h-3.5 w-3.5 flex-shrink-0" />}
              </span>
              <span className="truncate text-[0.75rem] leading-tight text-muted">@{username}</span>
            </span>
          </Link>
        </div>
      }
    >
      {latestUnreadFromThem && <MarkReadOnView conversationId={conversationId} latestMessageId={latestUnreadFromThem} />}
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-20 w-20 text-3xl" />
            <p className="mt-3 flex items-center gap-1 text-[1.0625rem] font-semibold">
              {otherProfile?.display_name || username}
              {otherProfile?.is_verified && <VerifiedBadge className="h-[17px] w-[17px]" />}
            </p>
            <p className="mt-1 text-[0.875rem] text-muted">Say hi to start the conversation.</p>
          </div>
        ) : (
          messages.map((message, i) => {
            const isMine = message.sender_id === user.id;
            const gif = gifFromRow(message);
            const attachment = attachmentFromRow(message);
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const time = new Date(message.created_at).getTime();
            // A timestamp separator whenever an hour or more passed —
            // iMessage's rhythm, instead of a time on every bubble.
            const showTime = !prev || time - new Date(prev.created_at).getTime() > 60 * 60 * 1000;
            const sameSenderAsPrev = prev && prev.sender_id === message.sender_id && !showTime;
            const lastInRun =
              !next ||
              next.sender_id !== message.sender_id ||
              new Date(next.created_at).getTime() - time > 60 * 60 * 1000;

            return (
              <div key={message.id}>
                {showTime && (
                  <p
                    className="mb-2 mt-4 text-center text-[0.6875rem] font-medium text-muted first:mt-0"
                    suppressHydrationWarning
                  >
                    {relativeTime(message.created_at)}
                  </p>
                )}
                <div
                  className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"} ${
                    sameSenderAsPrev ? "mt-0.5" : "mt-2"
                  }`}
                >
                  {/* Their photo sits beside the last message of each
                      run, the way Instagram's does; earlier messages in
                      the run keep the space so the bubbles line up. */}
                  {!isMine &&
                    (lastInRun ? (
                      <Link href={`/u/${username}`} aria-label={username} className="mb-0.5 flex-shrink-0">
                        <Avatar username={username} avatarUrl={avatarUrl} className="h-7 w-7 text-[0.6875rem]" />
                      </Link>
                    ) : (
                      <span aria-hidden className="w-7 flex-shrink-0" />
                    ))}
                  <div className={isMine ? "max-w-[78%]" : "max-w-[72%]"}>
                    <ReactableMessage messageId={message.id} isMine={isMine} text={message.body} initial={reactions.get(message.id) ?? NO_REACTIONS}>
                      {attachment?.kind === "image" ? (
                        <DmPhoto url={attachmentUrls.get(attachment.path) ?? null} width={attachment.width} height={attachment.height} />
                      ) : attachment?.kind === "audio" ? (
                        <VoiceNotePlayer
                          url={attachmentUrls.get(attachment.path) ?? null}
                          durationMs={attachment.durationMs}
                          seed={attachment.path}
                          mine={isMine}
                        />
                      ) : gif ? (
                        /* A GIF stands on its own, no bubble behind it. */
                        <GifImage gif={gif} className="select-none rounded-[18px]" />
                      ) : (
                        <div
                          className={`select-none rounded-[20px] px-3.5 py-2 text-[0.9375rem] leading-snug ${
                            isMine
                              ? `dm-gradient ${lastInRun ? "rounded-br-[6px]" : ""}`
                              : `bg-foreground/[0.09] text-foreground ${lastInRun ? "rounded-bl-[6px]" : ""}`
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{message.body}</p>
                        </div>
                      )}
                    </ReactableMessage>
                  </div>
                </div>
              </div>
            );
          })
        )}
    </ConversationScreen>
  );
}
