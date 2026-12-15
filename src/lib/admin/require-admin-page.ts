import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { getProfileByUserId } from "@/lib/db/profiles";

/** The admin check for an admin page that reads with the service-role
 * client. admin/layout.tsx gates every admin page on a full load, but a
 * layout isn't re-rendered on client navigation, so a request can ask for
 * just the page segment and skip it. Pages whose reads RLS already limits
 * to admins don't need this; anything that bypasses RLS does. Not an
 * admin (or signed out): a plain 404. */
export async function requireAdminPage(): Promise<{ userId: string }> {
  const user = await getCurrentUser();
  if (!user) notFound();
  const profile = await getProfileByUserId(await createClient(), user.id).catch(() => null);
  if (!profile?.is_admin) notFound();
  return { userId: user.id };
}
