import Link from "next/link";
import { Avatar } from "@/features/feed/avatar";
import { DmPhoto } from "@/features/messages/dm-photo";
import { VoiceNotePlayer } from "@/features/messages/voice-note-player";
import { ThreadStamp } from "@/features/messages/thread-stamp";
import { ReactableMessage } from "@/features/reactions/reactable-message";
import { GifImage } from "@/features/gifs/gif-image";
import { BackIcon, ChevronRightIcon } from "@/components/ui/icons";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { attachmentFromRow } from "@/lib/messages/attachment";
import { gifFromRow } from "@/lib/gifs";
import { NO_REACTIONS, type ReactionSummary } from "@/lib/reactions";
import type { Message } from "@/lib/db/messages";

const HOUR_MS = 60 * 60 * 1000;

export interface ThreadPerson {
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
}

/** The thread's top bar, iMessage-style: back on the left, the other
 * person's photo centred with their name under it, tapping through to
 * their profile. */
export function ThreadHeader({ person }: { person: ThreadPerson }) {
  return (
    <div className="grid grid-cols-[44px_1fr_44px] items-center px-2 pb-1.5 pt-1">
      <Link
        href="/messages"
        data-own-nav=""
        aria-label="Back to inbox"
        className="pressable flex h-11 w-11 items-center justify-center rounded-full text-foreground"
      >
        <BackIcon className="h-[1.375rem] w-[1.375rem]" />
      </Link>
      <Link
        href={`/u/${person.username}`}
        className="pressable mx-auto flex min-w-0 max-w-full flex-col items-center gap-1 rounded-[14px] px-2 py-0.5"
      >
        <Avatar username={person.username} avatarUrl={person.avatarUrl} className="h-10 w-10 text-sm" />
        <span className="flex max-w-full items-center gap-0.5 text-[0.75rem] font-medium leading-tight">
          <span className="truncate">{person.displayName || person.username}</span>
          {person.isVerified && <VerifiedBadge className="ml-0.5 h-3 w-3 flex-shrink-0" />}
          <ChevronRightIcon className="h-2.5 w-2.5 flex-shrink-0 text-muted" />
        </span>
      </Link>
      <span aria-hidden />
    </div>
  );
}

/** Every message in a DM, grouped into runs by sender. Bubbles in a run
 * sit 2px apart with their joined corners tucked in; a centred stamp
 * marks every gap of an hour or more, and the last message you sent
 * says "Seen" once they've opened it. */
export function MessageThread({
  messages,
  viewerId,
  person,
  reactions,
  attachmentUrls,
}: {
  messages: Message[];
  viewerId: string;
  person: ThreadPerson;
  reactions: Map<string, ReactionSummary>;
  attachmentUrls: Map<string, string>;
}) {
  const name = person.displayName || person.username;

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
        <Avatar username={person.username} avatarUrl={person.avatarUrl} className="h-24 w-24 text-3xl" />
        <p className="mt-4 flex items-center gap-1 text-[1.25rem] font-bold tracking-[-0.02em]">
          {name}
          {person.isVerified && <VerifiedBadge className="h-[18px] w-[18px]" />}
        </p>
        <p className="mt-0.5 text-[0.875rem] text-muted">@{person.username}</p>
        <Link
          href={`/u/${person.username}`}
          className="pressable mt-4 flex h-9 items-center rounded-full bg-foreground/[0.08] px-4 text-[0.8125rem] font-semibold"
        >
          View profile
        </Link>
        <p className="mt-8 text-[0.8125rem] text-muted">Say hi to start the conversation.</p>
      </div>
    );
  }

  const last = messages[messages.length - 1];
  const seenId = last.sender_id === viewerId && last.read_at ? last.id : null;

  return (
    <>
      {messages.map((message, i) => {
        const isMine = message.sender_id === viewerId;
        const gif = gifFromRow(message);
        const attachment = attachmentFromRow(message);
        const prev = messages[i - 1];
        const next = messages[i + 1];
        const time = new Date(message.created_at).getTime();
        const showTime = !prev || time - new Date(prev.created_at).getTime() > HOUR_MS;
        const firstInRun = showTime || !prev || prev.sender_id !== message.sender_id;
        const lastInRun =
          !next || next.sender_id !== message.sender_id || new Date(next.created_at).getTime() - time > HOUR_MS;

        // Joined corners tuck in on the sender's side; the run's last
        // bubble keeps a small corner as its tail.
        const shape = isMine
          ? `${firstInRun ? "" : "rounded-tr-[6px]"} rounded-br-[6px]`
          : `${firstInRun ? "" : "rounded-tl-[6px]"} rounded-bl-[6px]`;

        return (
          <div key={message.id}>
            {showTime && (
              <p
                className="mb-3 mt-6 text-center text-[0.6875rem] text-muted first:mt-1"
                suppressHydrationWarning
              >
                <ThreadStamp iso={message.created_at} />
              </p>
            )}
            <div className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"} ${firstInRun ? "mt-2" : "mt-[2px]"}`}>
              {/* Their photo sits beside the last message of each run;
                  earlier messages keep the space so the bubbles line up. */}
              {!isMine &&
                (lastInRun ? (
                  <Link href={`/u/${person.username}`} aria-label={person.username} className="mb-px flex-shrink-0">
                    <Avatar username={person.username} avatarUrl={person.avatarUrl} className="h-7 w-7 text-[0.6875rem]" />
                  </Link>
                ) : (
                  <span aria-hidden className="w-7 flex-shrink-0" />
                ))}
              <div className={isMine ? "max-w-[76%]" : "max-w-[72%]"}>
                <ReactableMessage
                  messageId={message.id}
                  isMine={isMine}
                  text={message.body}
                  initial={reactions.get(message.id) ?? NO_REACTIONS}
                >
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
                      className={`select-none rounded-[20px] px-3.5 py-[9px] text-[0.9375rem] leading-[1.35] ${shape} ${
                        isMine ? "bg-accent text-white" : "bg-foreground/[0.09] text-foreground"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    </div>
                  )}
                </ReactableMessage>
              </div>
            </div>
            {message.id === seenId && (
              <p className="mt-1 pr-1 text-right text-[0.6875rem] font-medium text-muted">Seen</p>
            )}
          </div>
        );
      })}
    </>
  );
}
