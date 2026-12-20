import { RecoverSession } from "@/features/auth/recover-session";

export const metadata = { title: "Signing you in", robots: { index: false } };

/** Finishes a link that carries its session in the URL's #fragment (the
 * password reset email, see requestPasswordReset), which the server never
 * sees: the browser reads it and signs in here. */
export default function RecoverPage() {
  return <RecoverSession />;
}
