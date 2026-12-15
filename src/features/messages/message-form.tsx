"use client";

import { useActionState, useRef, useEffect, useState, startTransition } from "react";
import { sendMessageAction, type SendMessageState } from "@/features/messages/actions";
import { GifButton, GifPicker } from "@/features/gifs/gif-picker";
import type { GifRef } from "@/lib/gifs";
import { ArrowUpIcon, CameraIcon, GalleryIcon, MicIcon, TrashIcon } from "@/components/ui/icons";
import { createClient } from "@/lib/supabase/client";
import { uploadDmPhoto, uploadDmVoiceNote } from "@/lib/storage/dm-upload";
import { uploadErrorMessage } from "@/lib/storage/upload-errors";
import { formatVoiceDuration, MAX_VOICE_NOTE_MS, MIN_VOICE_NOTE_MS } from "@/lib/messages/attachment";
import { useVoiceRecorder } from "@/features/messages/use-voice-recorder";

const initialState: SendMessageState = { error: null };

/** Instagram-style composer: one soft pill with the camera on the left.
 * Empty, it offers a voice note, a photo from the library and a GIF;
 * once there's text, a round send button takes their place. Recording a
 * voice note turns the pill into the recorder: bin to cancel, send to
 * send. */
export function MessageForm({ conversationId, userId }: { conversationId: string; userId: string }) {
  const action = sendMessageAction.bind(null, conversationId);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [gifOpen, setGifOpen] = useState(false);
  const [hasText, setHasText] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const wasPending = useRef(false);
  // Only a sent text clears the field: a photo or GIF sent while
  // something is typed mustn't wipe the draft.
  const resetAfterSend = useRef(false);
  const recorder = useVoiceRecorder(() => void sendVoiceNote());

  useEffect(() => {
    if (wasPending.current && !isPending) {
      if (resetAfterSend.current && !state.error) formRef.current?.reset();
      resetAfterSend.current = false;
    }
    wasPending.current = isPending;
  }, [isPending, state.error]);

  function submit(fields: Record<string, string>) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.set(k, v);
    startTransition(() => formAction(fd));
  }

  function sendGif(gif: GifRef) {
    setGifOpen(false);
    submit({ gif_id: gif.id, gif_width: String(gif.width), gif_height: String(gif.height) });
  }

  async function sendPhoto(file: File | undefined) {
    if (!file || busy) return;
    setLocalError(null);
    setGifOpen(false);
    setBusy("Sending photo...");
    try {
      const photo = await uploadDmPhoto(createClient(), conversationId, userId, file);
      submit({
        attachment_kind: "image",
        attachment_path: photo.path,
        attachment_width: String(photo.width),
        attachment_height: String(photo.height),
      });
    } catch (err) {
      setLocalError(uploadErrorMessage(err, "Couldn't send that photo."));
    } finally {
      setBusy(null);
    }
  }

  async function startRecording() {
    setLocalError(null);
    setGifOpen(false);
    const error = await recorder.start();
    if (error) setLocalError(error);
  }

  async function sendVoiceNote() {
    const recording = await recorder.finish();
    if (!recording) return;
    if (recording.durationMs < MIN_VOICE_NOTE_MS) {
      setLocalError("Hold on a little longer to record a voice message.");
      return;
    }
    setBusy("Sending voice message...");
    try {
      const { path } = await uploadDmVoiceNote(createClient(), conversationId, userId, recording.blob, recording.format);
      submit({ attachment_kind: "audio", attachment_path: path, attachment_duration_ms: String(Math.round(recording.durationMs)) });
    } catch (err) {
      setLocalError(uploadErrorMessage(err, "Couldn't send that voice message."));
    } finally {
      setBusy(null);
    }
  }

  const error = localError ?? state.error;
  const working = busy !== null || isPending;
  const iconButton = "pressable flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-foreground/85 disabled:opacity-40";

  return (
    <form
      ref={formRef}
      action={formAction}
      onReset={() => setHasText(false)}
      onSubmit={(e) => {
        // Enter pressed again while the first send is in flight would
        // queue the same text twice.
        if (isPending || busy) {
          e.preventDefault();
          return;
        }
        resetAfterSend.current = true;
        setLocalError(null);
      }}
      className="flex flex-col gap-1.5"
    >
      {error && <p className="px-2 text-[0.8125rem] text-danger">{error}</p>}
      {busy && <p className="px-2 text-[0.8125rem] text-muted">{busy}</p>}
      {gifOpen && <GifPicker onPick={sendGif} onClose={() => setGifOpen(false)} disabled={isPending} />}

      {/* Picked files go straight up; the inputs clear so the same photo
          can be sent twice. */}
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void sendPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <input
        ref={libraryRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          void sendPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {recorder.recording ? (
        <div className="flex min-h-11 items-center gap-2 rounded-full bg-foreground/[0.06] py-1 pl-1 pr-1 ring-1 ring-inset ring-foreground/[0.07]">
          <button type="button" onClick={recorder.cancel} aria-label="Cancel voice message" className={`${iconButton} text-danger`}>
            <TrashIcon className="h-[1.125rem] w-[1.125rem]" />
          </button>
          <span aria-hidden className="h-2.5 w-2.5 flex-shrink-0 animate-pulse rounded-full bg-danger" />
          <span className="text-[0.9375rem] tabular-nums text-foreground" aria-live="polite">
            {formatVoiceDuration(recorder.elapsedMs)}
          </span>
          <span className="relative h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-foreground/10">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-foreground/40"
              style={{ width: `${Math.min(100, (recorder.elapsedMs / MAX_VOICE_NOTE_MS) * 100)}%` }}
            />
          </span>
          <button
            type="button"
            onClick={() => void sendVoiceNote()}
            aria-label="Send voice message"
            className="pressable flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white"
          >
            <ArrowUpIcon className="h-[1.125rem] w-[1.125rem]" />
          </button>
        </div>
      ) : (
        <div className="flex min-h-11 items-center gap-1 rounded-full bg-foreground/[0.06] py-1 pl-1 pr-1 ring-1 ring-inset ring-foreground/[0.07]">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            disabled={working}
            aria-label="Take a photo"
            className="pressable flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-foreground/[0.1] text-foreground disabled:opacity-50"
          >
            <CameraIcon className="h-[1.125rem] w-[1.125rem]" />
          </button>
          <input
            name="body"
            placeholder="Message..."
            maxLength={4000}
            autoComplete="off"
            aria-label="Message"
            onFocus={() => setGifOpen(false)}
            onInput={(e) => setHasText(e.currentTarget.value.trim().length > 0)}
            className="min-w-0 flex-1 bg-transparent py-1.5 pl-1.5 text-[0.9375rem] text-foreground placeholder:text-muted/70 focus:outline-none"
          />
          {hasText ? (
            <button
              type="submit"
              disabled={isPending}
              aria-label="Send"
              className="animate-tab-content-in pressable flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-accent text-white disabled:opacity-50"
            >
              <ArrowUpIcon className="h-[1.125rem] w-[1.125rem]" />
            </button>
          ) : (
            <>
              <button type="button" onClick={() => void startRecording()} disabled={working} aria-label="Record a voice message" className={iconButton}>
                <MicIcon className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => libraryRef.current?.click()} disabled={working} aria-label="Send a photo" className={iconButton}>
                <GalleryIcon className="h-5 w-5" />
              </button>
              <span className="flex h-9 items-center pr-1">
                <GifButton open={gifOpen} onClick={() => setGifOpen((o) => !o)} />
              </span>
            </>
          )}
        </div>
      )}
    </form>
  );
}
