"use client";

import { REFERRAL_POINTS } from "@/lib/invites/rewards";
import { startTransition, useActionState } from "react";
import { nameInviterAction, type NameInviterState } from "@/features/invites/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UsersIcon } from "@/components/ui/icons";

const initialState: NameInviterState = { error: null, inviterUsername: null, promoMessage: null };

/** "Got an invite or promo code?" for a new account: who invited them
 * (when no invite link was remembered: the App Store, or a confirm email
 * opened elsewhere), or a promo code like SORZA300. With `promoOnly`
 * (they already have an inviter) it just takes promo codes. */
export function NameInviterForm({ defaultValue = "", promoOnly = false }: { defaultValue?: string; promoOnly?: boolean }) {
  const [state, formAction, isPending] = useActionState(nameInviterAction, initialState);

  if (state.inviterUsername) return <InvitedBy username={state.inviterUsername} />;

  return (
    <form
      // Dispatched by hand: a plain form action resets the fields after every
      // submit, which wiped a mistyped code before the person could fix it.
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
      className="glass-raised elev-1 rounded-[22px] p-4">
      {promoOnly && <input type="hidden" name="mode" value="promo" />}
      <label htmlFor="inviter" className="block text-[0.9375rem] font-semibold">
        {promoOnly ? "Got a promo code?" : "Got an invite or promo code?"}
      </label>
      <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
        {promoOnly
          ? "Enter it for free Coins."
          : `Enter who invited you and you each get ${REFERRAL_POINTS} Coins once you add your ride. Promo codes go here too.`}
      </p>
      {state.promoMessage && (
        <p role="status" className="mt-2 text-[0.875rem] font-semibold text-success">
          {state.promoMessage}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <Input
          key={state.promoMessage ?? "input"}
          id="inviter"
          name="inviter"
          defaultValue={state.promoMessage ? "" : defaultValue}
          placeholder={promoOnly ? "Code" : "@username or code"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" disabled={isPending} className="h-12 flex-shrink-0 px-5 font-semibold">
          {isPending ? "Adding…" : "Add"}
        </Button>
      </div>
      {state.error && (
        <p role="alert" className="mt-2 px-1 text-[0.8125rem] font-medium text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function InvitedBy({ username }: { username: string }) {
  return (
    <div className="glass-raised elev-1 flex items-center gap-3 rounded-[22px] p-4">
      <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
        <UsersIcon className="h-5 w-5" />
      </span>
      <p className="min-w-0 text-[0.9375rem] leading-snug">
        Invited by <span className="font-semibold">@{username}</span>
        <span className="block text-[0.8125rem] text-muted">
          You each get {REFERRAL_POINTS} Coins once you&apos;ve added your ride.
        </span>
      </p>
    </div>
  );
}
