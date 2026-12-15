"use client";

import { useState, useTransition } from "react";
import { sendCoinsAction } from "@/features/admin/actions";
import { PointsIcon } from "@/components/ui/points-icon";
import { GIFT_MAX, GIFT_PRESETS, parseGiftAmount } from "@/lib/points/gift";

/** Send someone Coins from their profile's ⋯ menu, next to the verified
 * badge. Only rendered for admins; sendCoinsAction checks that again.
 * Pick or type an amount, then confirm: the confirm step names the
 * person and the amount, so a stray tap never sends anything. */
export function SendCoinsButton({ userId, username }: { userId: string; username: string }) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [confirming, setConfirming] = useState<number | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const amount = parseGiftAmount(input);
  const coins = (n: number) => `${n.toLocaleString("en-US")} Coins`;

  function reset() {
    setOpen(false);
    setInput("");
    setConfirming(null);
    setError(null);
  }

  function send(n: number) {
    setError(null);
    startTransition(async () => {
      try {
        await sendCoinsAction(userId, n);
        setSent(n);
        reset();
      } catch {
        setError("Couldn't send the Coins. Try again.");
      }
    });
  }

  if (confirming !== null) {
    return (
      <div className="flex w-full flex-col gap-2.5">
        <p className="text-sm">
          Send @{username} <span className="font-semibold">{coins(confirming)}</span>?
        </p>
        <div className="flex items-center gap-2 text-sm">
          <button
            type="button"
            disabled={isPending}
            onClick={() => send(confirming)}
            className="min-h-11 px-2 font-semibold text-accent disabled:opacity-60"
          >
            {isPending ? "Sending…" : "Send"}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              setConfirming(null);
              setError(null);
            }}
            className="min-h-11 px-2 text-muted disabled:opacity-60"
          >
            Back
          </button>
        </div>
        {error && <p className="text-[0.8125rem] text-danger">{error}</p>}
      </div>
    );
  }

  if (open) {
    return (
      <div className="flex w-full flex-col gap-3">
        <p className="text-sm">How many Coins for @{username}?</p>
        <div className="flex flex-wrap gap-2">
          {GIFT_PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setConfirming(n)}
              className="pressable numeral min-h-11 rounded-full bg-foreground/[0.07] px-4 text-[0.8125rem] font-semibold"
            >
              {n.toLocaleString("en-US")}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (amount !== null) setConfirming(amount);
          }}
        >
          <input
            inputMode="numeric"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Other amount"
            aria-label="Other amount of Coins"
            className="numeral h-11 min-w-0 flex-1 rounded-full bg-foreground/[0.07] px-3.5 text-[0.875rem] outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button
            type="submit"
            disabled={amount === null}
            className="min-h-11 px-2 text-sm font-semibold text-accent disabled:opacity-40"
          >
            Next
          </button>
        </form>
        {input.trim() !== "" && amount === null && (
          <p className="text-[0.8125rem] text-muted">A whole number from 1 to {GIFT_MAX.toLocaleString("en-US")}.</p>
        )}
        <button type="button" onClick={reset} className="min-h-11 self-start text-sm text-muted">
          Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={() => {
          setSent(null);
          setOpen(true);
        }}
        className="flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-foreground"
      >
        <PointsIcon className="h-4 w-4" />
        Send Coins
      </button>
      {sent !== null && <p className="text-[0.8125rem] text-success">Sent {coins(sent)} to @{username}.</p>}
    </div>
  );
}
