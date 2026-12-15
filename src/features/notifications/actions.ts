"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { markAllNotificationsRead } from "@/lib/db/notifications";

/** Marks every notification read. Called as soon as Activity is on
 * screen, so the tab bar's badge and the inbox's Activity row clear the
 * way they do in every social app; the button is only the fallback when
 * that fails. Resolves to whether it worked. */
export async function markAllNotificationsReadAction(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  try {
    await markAllNotificationsRead(supabase, user.id);
  } catch {
    return false;
  }
  revalidatePath("/notifications");
  revalidatePath("/messages");
  return true;
}
