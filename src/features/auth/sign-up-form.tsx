"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUp, type AuthActionState } from "@/features/auth/actions";
import { OAuthButtons } from "@/features/auth/oauth-buttons";
import { TermsCheckbox } from "@/features/auth/terms-checkbox";
import { Hcaptcha } from "@/features/auth/hcaptcha";
import { useAuthGate } from "@/features/auth/use-auth-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Callout } from "@/components/ui/callout";

const initialState: AuthActionState = { error: null };

export function SignUpForm() {
  const [state, formAction, isPending] = useActionState(
    signUp,
    initialState,
  );
  const { acceptedTerms, setAcceptedTerms, setCaptchaVerified, nudge, allowOAuth, guardSubmit } = useAuthGate(formAction);

  return (
    <form action={formAction} onSubmit={guardSubmit} className="flex flex-col gap-4">
      {state.error && <Callout tone="danger">{state.error}</Callout>}
      <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} attention={nudge === "terms"} />
      <OAuthButtons allowStart={allowOAuth} />

      {/* Honeypot — invisible to real users, tab-skipped, never
          autofilled. A bot that blindly fills every input trips it. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      <div>
        <Label htmlFor="username">Username</Label>
        <Input
          className="border-transparent bg-fill"
          id="username"
          name="username"
          autoComplete="username"
          // iOS capitalises the first letter by default, and usernames
          // are lowercase only: that used to fail on the first try.
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={24}
          placeholder="turbo_dan"
          required
        />
      </div>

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

      <div>
        <Label htmlFor="password">Password</Label>
        <Input
          className="border-transparent bg-fill"
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      <Hcaptcha name="captchaToken" onVerifiedChange={setCaptchaVerified} resetSignal={state} />
      {nudge === "captcha" && (
        <p role="alert" className="-mt-2 px-1 text-[0.8125rem] font-medium text-accent">
          Tick &ldquo;I am human&rdquo; above first.
        </p>
      )}

      <Button type="submit" disabled={isPending} className="mt-2 h-12 w-full text-[1rem] font-semibold">
        {isPending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-[0.875rem] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-accent">
          Log in
        </Link>
      </p>
    </form>
  );
}
