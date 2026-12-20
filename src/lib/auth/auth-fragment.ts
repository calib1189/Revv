/** What an emailed Supabase link left in the URL's #fragment: a session
 * (implicit flow), an error (expired or used link), or nothing. */
export type AuthFragment =
  | { kind: "session"; accessToken: string; refreshToken: string; type: string | null }
  | { kind: "error"; code: string }
  | { kind: "none" };

export function parseAuthFragment(hash: string): AuthFragment {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const error = params.get("error_code") ?? params.get("error");
  if (error) return { kind: "error", code: error };
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (accessToken && refreshToken) return { kind: "session", accessToken, refreshToken, type: params.get("type") };
  return { kind: "none" };
}
