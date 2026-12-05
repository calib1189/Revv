import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { sendPushToUser } from "@/lib/push/send";

const METHODS: Record<string, string> = { google: "Google", apple: "Apple", email: "email" };

/** How an account was created, from Supabase's app_metadata.provider. */
export function signupMethod(provider: string | undefined): string | null {
  return (provider && METHODS[provider]) || null;
}

/** An account's name before its owner picks one (handle_new_user, 0001). */
const PLACEHOLDER = /^user_[0-9a-f]{8}$/;

/** The push an admin gets when someone creates an account. */
export function newAccountPush({
  username,
  method,
  inLastDay,
}: {
  username: string | null;
  method: string | null;
  inLastDay: number | null;
}) {
  const who = username && !PLACEHOLDER.test(username) ? `@${username}` : "Someone";
  const how = method ? ` with ${method}` : "";
  const count = inLastDay != null ? ` · ${inLastDay} in the last 24 hours` : "";
  return { title: "New account on SORZA", body: `${who} signed up${how}${count}`, url: "/admin/users" };
}

/** Pushes every admin (iPhone app and browsers they've turned push on
 * in) that an account was just created. Called by the database the
 * moment the profile row is inserted (0148), so it covers email, Google
 * and Apple sign-ups alike. Best-effort: never throws. */
export async function notifyAdminsOfNewAccount(userId: string): Promise<void> {
  try {
    const supabase = createServiceRoleClient();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const [{ data: admins }, { data: profile }, { count }, { data: auth }] = await Promise.all([
      supabase.from("profiles").select("id").eq("is_admin", true),
      supabase.from("profiles").select("username").eq("id", userId).maybeSingle(),
      supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since),
      supabase.auth.admin.getUserById(userId),
    ]);
    const provider = auth?.user?.app_metadata?.provider;
    const payload = newAccountPush({
      username: profile?.username ?? null,
      method: signupMethod(typeof provider === "string" ? provider : undefined),
      inLastDay: count ?? null,
    });
    await Promise.allSettled(
      (admins ?? []).filter((a) => a.id !== userId).map((a) => sendPushToUser(a.id, payload, "updates")),
    );
  } catch (err) {
    console.error("New account push not sent:", err);
  }
}
