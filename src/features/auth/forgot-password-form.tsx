"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { requestPasswordReset, type AuthActionState } from "@/features/auth/actions";
import { Hcaptcha } from "@/features/auth/hcaptcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Callout } from "@/components/ui/callout";

const initialState: AuthActionState = { error: null };

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    requestPasswordReset,
    initialState,
  );
  const [captchaVerified, setCaptchaVerified] = useState(false);
  const [nudge, setNudge] = useState(false);

  // Same rule as the login forms: the button stays live and a tap says
  // what's missing, instead of a greyed-out button that ignores taps.
  function guardSubmit(event: FormEvent<HTMLFormElement>) {
    if (captchaVerified) return;
    event.preventDefault();
    setNudge(true);
  }

  return (
    <form action={formAction} onSubmit={guardSubmit} className="flex flex-col gap-4">
      {state.error && <Callout tone="danger">{state.error}</Callout>}

      <div>
        <Label htmlFor="email">Email</Label>
        <Input
          className="border-transparent bg-fill"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          required
        />
      </div>

      <Hcaptcha
        name="captchaToken"
        onVerifiedChange={(verified) => {
          setCaptchaVerified(verified);
          if (verified) setNudge(false);
        }}
      />
      {nudge && (
        <p role="alert" className="-mt-2 px-1 text-[0.8125rem] font-medium text-accent">
          Tick &ldquo;I am human&rdquo; above first.
        </p>
      )}

      <Button type="submit" disabled={isPending} className="mt-2 h-12 w-full text-[1rem] font-semibold">
        {isPending ? "Sending…" : "Send reset link"}
      </Button>

      <p className="text-center text-[0.875rem] text-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-accent">
          Log in
        </Link>
      </p>
    </form>
  );
}
