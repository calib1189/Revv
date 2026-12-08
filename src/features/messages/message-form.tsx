"use client";

import { useActionState, useRef, useEffect, useState, startTransition } from "react";
import { sendMessageAction, type SendMessageState } from "@/features/messages/actions";
import { GifButton, GifPicker } from "@/features/gifs/gif-picker";
import type { GifRef } from "@/lib/gifs";
import { ArrowUpIcon } from "@/components/ui/icons";

const initialState: SendMessageState = { error: null };

/** Instagram-style composer: one soft pill. Empty, it offers a GIF;
 * once there's text, a round send button takes that spot. */
export function MessageForm({ conversationId }: { conversationId: string }) {
  const action = sendMessageAction.bind(null, conversationId);
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [gifOpen, setGifOpen] = useState(false);
  const [hasText, setHasText] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const wasPending = useRef(false);

  useEffect(() => {
    if (wasPending.current && !isPending && !state.error) {
      formRef.current?.reset();
    }
    wasPending.current = isPending;
  }, [isPending, state.error]);

  function sendGif(gif: GifRef) {
    const fd = new FormData();
    fd.set("gif_id", gif.id);
    fd.set("gif_width", String(gif.width));
    fd.set("gif_height", String(gif.height));
    setGifOpen(false);
    startTransition(() => formAction(fd));
  }

  return (
    <form ref={formRef} action={formAction} onReset={() => setHasText(false)} className="flex flex-col gap-1.5">
      {state.error && <p className="px-2 text-[0.8125rem] text-danger">{state.error}</p>}
      {gifOpen && <GifPicker onPick={sendGif} onClose={() => setGifOpen(false)} disabled={isPending} />}
      <div className="flex min-h-11 items-center gap-1 rounded-full bg-foreground/[0.07] py-1 pl-4 pr-1">
        <input
          name="body"
          placeholder="Message..."
          maxLength={4000}
          autoComplete="off"
          aria-label="Message"
          onFocus={() => setGifOpen(false)}
          onInput={(e) => setHasText(e.currentTarget.value.trim().length > 0)}
          className="min-w-0 flex-1 bg-transparent py-1.5 text-[0.9375rem] text-foreground placeholder:text-muted/70 focus:outline-none"
        />
        {hasText ? (
          <button
            type="submit"
            disabled={isPending}
            aria-label="Send"
            className="dm-gradient pressable flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full disabled:opacity-50"
          >
            <ArrowUpIcon className="h-[1.125rem] w-[1.125rem]" />
          </button>
        ) : (
          <span className="flex h-9 items-center pr-1.5">
            <GifButton open={gifOpen} onClick={() => setGifOpen((o) => !o)} />
          </span>
        )}
      </div>
    </form>
  );
}
