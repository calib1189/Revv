"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { buttonClassName } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/auth-card";
import { isSafeAppPath } from "@/lib/push/validation";
import { parseAuthFragment, type AuthFragment } from "@/lib/auth/auth-fragment";

/** Reads the session an emailed link left in the #fragment, saves it as
 * this browser's sign-in (cookies, like any other sign-in), and moves on:
 * a reset link to the new-password page. */
export function RecoverSession() {
  const [failed, setFailed] = useState(false);
  // Read once: the fragment is wiped from the address bar right after, and
  // an effect can run twice (React's dev double-run, a remount).
  const read = useRef<{ fragment: AuthFragment; requested: string | null } | null>(null);

  useEffect(() => {
    read.current ??= {
      fragment: parseAuthFragment(window.location.hash),
      requested: new URLSearchParams(window.location.search).get("next"),
    };
    const { fragment, requested } = read.current;
    // Drop the tokens from the address bar and history straight away.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    if (fragment.kind === "none") {
      window.location.replace("/login");
      return;
    }
    if (fragment.kind === "error") {
      // An expired or used link: a microtask, so it isn't a state update
      // during the effect itself.
      void Promise.resolve().then(() => setFailed(true));
      return;
    }
    const to = fragment.type === "recovery" ? "/reset-password" : isSafeAppPath(requested) ? requested : "/feed";
    createClient()
      .auth.setSession({ access_token: fragment.accessToken, refresh_token: fragment.refreshToken })
      .then(({ error }) => {
        if (error) setFailed(true);
        // A full load, so the server renders the next page signed in.
        else window.location.replace(to);
      })
      .catch(() => setFailed(true));
  }, []);

  if (!failed) {
    return (
      <AuthCard title="One moment" subtitle="Opening your link…">
        <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground" aria-label="Loading" />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Link expired" subtitle="This link has expired or was already used.">
      <Link href="/forgot-password" className={buttonClassName("primary", "h-12 w-full text-[1rem] font-semibold")}>
        Request a New Link
      </Link>
    </AuthCard>
  );
}
