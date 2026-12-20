"use server";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { validateUsername } from "@/lib/validation/username";
import { parseLoginIdentifier } from "@/lib/auth/login-identifier";
import { trackEvent } from "@/lib/analytics/track";
import { getProfileByUserId } from "@/lib/db/profiles";
import {
  isUnderSignupRateLimit,
  recordSignupAttempt,
} from "@/lib/auth/signup-rate-limit";
import { getClientIp } from "@/lib/http/get-client-ip";
import { deleteDevicePushToken } from "@/lib/db/device-push-tokens";
import { isSafeAppPath, isValidDeviceToken } from "@/lib/push/validation";
import { readAccountStash, resumeNextStashedAccount, writeAccountStash } from "@/lib/auth/account-switching";
import { unstashAccount } from "@/lib/auth/account-stash";

export interface AuthActionState {
  error: string | null;
}

/** The email behind a SORZA username, for signing in by username. Server
 * only (service role: auth emails aren't readable any other way). Null
 * for no such username, or an account with no email. */
async function emailForUsername(username: string): Promise<string | null> {
  const service = createServiceRoleClient();
  const { data: profile, error } = await service.from("profiles").select("id").eq("username", username).maybeSingle();
  if (error || !profile) return null;
  const { data, error: userError } = await service.auth.admin.getUserById(profile.id);
  if (userError) return null;
  return data.user?.email ?? null;
}

function friendlyError(message: string): string {
  if (message.toLowerCase().includes("duplicate")) {
    return "That username is already taken.";
  }
  if (message.toLowerCase().includes("invalid login credentials")) {
    // Accounts made with Google or Apple have no password at all, and
    // that's the most common way to get here with the right email.
    return "Incorrect email or password. Signed up with Google or Apple? Use that button instead.";
  }
  return message;
}

export async function signUp(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  // Honeypot: a field real users never see or fill (hidden off-screen in
  // the form). A simple bot that fills every input trips this — reject
  // quietly, no hint that anything special happened.
  if (String(formData.get("website") ?? "").length > 0) {
    return { error: "Something went wrong. Try again." };
  }

  if (!formData.get("acceptTerms")) {
    return { error: "Please agree to the Terms of Service to continue." };
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  // Lowercased here too: a capital from autocorrect isn't a different name.
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const captchaToken = String(formData.get("captchaToken") ?? "");

  const usernameError = validateUsername(username);
  if (usernameError) return { error: usernameError };
  if (!email) return { error: "Email is required." };
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const origin = (await headers()).get("origin");
  const supabase = await createClient();

  const ip = await getClientIp();
  if (!(await isUnderSignupRateLimit(supabase, ip))) {
    return { error: "Too many signups from this network. Try again later." };
  }
  await recordSignupAttempt(supabase, ip);

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { username },
      emailRedirectTo: `${origin}/auth/callback`,
      captchaToken,
    },
  });

  if (error) return { error: friendlyError(error.message) };

  if (data.user) {
    await trackEvent(supabase, data.user.id, "signup");
  }

  redirect("/signup/check-email");
}

export async function signIn(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  if (!formData.get("acceptTerms")) {
    return { error: "Please agree to the Terms of Service to continue." };
  }

  const identifier = parseLoginIdentifier(String(formData.get("email") ?? ""));
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/feed");
  const captchaToken = String(formData.get("captchaToken") ?? "");

  if (identifier.kind === "invalid" || !password) {
    return { error: "Enter your email or username, and your password." };
  }

  // A username signs in as that account's email, looked up here on the
  // server; the email itself is never sent back. Every way a username
  // sign-in can fail reads the same, so the box can't be used to learn
  // anything about an account (usernames are public; emails aren't).
  const usernameFailure = "Incorrect username or password.";
  let email: string;
  if (identifier.kind === "username") {
    const found = await emailForUsername(identifier.value).catch(() => null);
    if (!found) return { error: usernameFailure };
    email = found;
  } else {
    email = identifier.value;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken },
  });

  if (error) {
    if (identifier.kind === "username" && error.message.toLowerCase().includes("invalid login credentials")) {
      return { error: usernameFailure };
    }
    return { error: friendlyError(error.message) };
  }

  if (data.user) {
    const profile = await getProfileByUserId(supabase, data.user.id);
    if (!profile?.onboarded_at) redirect("/welcome");
  }

  // A path on this site only: "//evil.com" also starts with "/".
  redirect(isSafeAppPath(next) ? next : "/feed");
}

export async function signOut(formData: FormData): Promise<void> {
  const supabase = await createClient();

  // Detach this device from the account BEFORE the session ends: the
  // delete goes through RLS as the signed-in user, which stops working
  // the moment signOut() runs. Best-effort — failing to remove a token
  // must never trap someone in a session they are trying to leave.
  const pushToken = formData.get("pushToken");
  if (isValidDeviceToken(pushToken)) {
    await deleteDevicePushToken(supabase, pushToken).catch(() => {});
  }

  await supabase.auth.signOut();
  // Another account still signed in on this device opens next, the way
  // Instagram does, instead of dropping them at the landing page.
  if (await resumeNextStashedAccount(supabase, pushToken)) redirect("/feed");
  redirect("/");
}

export async function requestPasswordReset(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim();
  const captchaToken = String(formData.get("captchaToken") ?? "");
  if (!email) return { error: "Email is required." };

  const origin = (await headers()).get("origin");
  // Not the cookie-backed client: that one uses the PKCE flow, whose link
  // only works in the browser that asked for it (it needs a code verifier
  // cookie left there). People ask in the app or one browser and open the
  // email in Mail, Gmail or Safari, so the link failed and dropped them
  // on the login page. The implicit flow's link carries the session itself
  // (in the URL's #fragment, read by /auth/recover), so it works anywhere.
  const supabase = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  // Always redirect to the check-your-email screen, even on failure — this
  // avoids leaking which emails have accounts.
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
    captchaToken,
  });

  redirect("/forgot-password/check-email");
}

export async function updatePassword(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: friendlyError(error.message) };

  redirect("/feed");
}

/** Permanently deletes the signed-in user's account. auth.users -> profiles
 * cascades through every table that references profiles or vehicles (per
 * the schema), so this removes the user's builds, posts, comments, likes,
 * etc. Uses the service-role client because deleting an auth.users row
 * requires the admin API — never exposed to the client, and always scoped
 * to the caller's own session id, never a client-supplied id. */
export async function deleteAccount(): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Delete first, sign out after: signing out first meant a failed delete
  // left them logged out with the account still there and no word why.
  const admin = createServiceRoleClient();
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return { error: "Couldn't delete your account. Check your connection and try again." };
  await supabase.auth.signOut().catch(() => {});

  // A deleted account can't stay in the switcher, and anyone else signed
  // in on this device carries on as them.
  await writeAccountStash(unstashAccount(await readAccountStash(), user.id));
  if (await resumeNextStashedAccount(supabase)) redirect("/feed");
  redirect("/");
}

export interface WebHandoffResult {
  tokenHash?: string;
  error?: string;
}

/**
 * Apple requires In-App Purchase for anything that unlocks a feature
 * *inside* the app — ad campaigns, shop promotions, and meetup boosts
 * all charge through Stripe directly, which is the wrong side of that
 * line even though what's being sold is real-world visibility, not
 * digital content. Rather than build a second, parallel StoreKit
 * billing path (the "TikTok" approach — real engineering cost, plus
 * Apple's cut on every sale), the native app instead hands the
 * purchase off to the website entirely: this mints a one-time sign-in
 * token for the signed-in user, and WebHandoffButton opens
 * webHandoffUrl(token, path) in the external system browser, never the
 * app's own WebView, so nothing resembling a purchase flow is ever
 * presented from inside the app — the same pattern Netflix and Spotify
 * use for subscriptions. The checkout itself is never created here; the
 * equivalent web page creates its own draft/session when the person
 * completes the flow there, so a handoff nobody finishes doesn't leave
 * an orphaned pending-payment row behind.
 *
 * The token isn't tied to a page — webHandoffUrl adds that — so one
 * token serves every handoff button on screen. Minting a new one voids
 * the last (and any password-reset email still outstanding, which shares
 * the same slot), which is why WebHandoffButton only mints once someone
 * is actually looking at one.
 */
export async function createWebHandoffAction(): Promise<WebHandoffResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "You must be logged in." };
  if (!user.email) return { error: "Your account needs a confirmed email." };

  const admin = createServiceRoleClient();
  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: user.email,
  });
  // Only the hashed token is used, never data.properties.action_link: that
  // link goes through Supabase's own verify page, which hands the session
  // back in the URL's #fragment — out of reach of /auth/callback on the
  // server, so the browser landed signed out. /auth/callback redeems the
  // token itself instead (see webHandoffUrl).
  if (error || !data.properties?.hashed_token) {
    return { error: "Couldn't reach the website. Try again." };
  }

  return { tokenHash: data.properties.hashed_token };
}
