"use client";

import { startTransition, useState, type FormEvent } from "react";

export const TERMS_CHECKBOX_ID = "accept-terms";

export type AuthNudge = "terms" | "captcha" | null;

/** The login and signup forms' "agree first" rule. Nobody can sign in
 * until the terms box is ticked (App Store guideline 1.2), but the
 * buttons stay tappable: a greyed-out button that silently ignores taps
 * reads as a frozen app, so a tap instead points at what's missing. */
export function useAuthGate(dispatch: (formData: FormData) => void) {
  const [acceptedTerms, setAcceptedTermsState] = useState(false);
  const [captchaVerified, setCaptchaVerifiedState] = useState(false);
  const [nudge, setNudge] = useState<AuthNudge>(null);

  function setAcceptedTerms(accepted: boolean) {
    setAcceptedTermsState(accepted);
    if (accepted) setNudge((n) => (n === "terms" ? null : n));
  }

  function setCaptchaVerified(verified: boolean) {
    setCaptchaVerifiedState(verified);
    if (verified) setNudge((n) => (n === "captcha" ? null : n));
  }

  /** True when the terms still need ticking, after pointing at the box. */
  function blockedOnTerms(): boolean {
    if (acceptedTerms) return false;
    setNudge("terms");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(TERMS_CHECKBOX_ID)
      ?.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
    return true;
  }

  /** For Google and Apple: may the sign-in start? */
  function allowOAuth(): boolean {
    return !blockedOnTerms();
  }

  /** For the email form: stops the submit when something is missing, and
   * otherwise runs the server action itself. The native submit is always
   * prevented (React then skips the form's own action): a form action
   * that React runs resets every field when it finishes, so a mistyped
   * password used to wipe the email and visually untick the controlled
   * terms box while its state stayed ticked. Dispatching by hand keeps
   * what they typed. */
  function guardSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blockedOnTerms()) return;
    if (!captchaVerified) {
      setNudge("captcha");
      return;
    }
    const formData = new FormData(event.currentTarget);
    startTransition(() => dispatch(formData));
  }

  return { acceptedTerms, setAcceptedTerms, setCaptchaVerified, nudge, allowOAuth, guardSubmit };
}
