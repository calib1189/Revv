import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { sendPushToUser } from "@/lib/push/send";
import { runInBatches } from "@/lib/push/afternoon";
import { claimLogSlot } from "@/lib/daily/notify";

export const runtime = "nodejs";
export const maxDuration = 60;

/** One-off, admin-only: asks every member to share the car meets near
 * them ("Share a meet you saw", 0124), since local meets live on
 * Instagram and Facebook where SORZA can't see them. Logged under a fixed
 * key so running it again never sends anyone a second one. */
const LOG_DAY = "2000-01-02";
const LOG_SLOT = 0; // the log only takes slots 0-9; the fixed day keeps it unique

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Not found", { status: 404 });
  const profile = await getProfileByUserId(await createClient(), user.id).catch(() => null);
  if (!profile?.is_admin) return new NextResponse("Not found", { status: 404 });

  const service = createServiceRoleClient();
  const { data: members, error } = await service.from("profiles").select("id").range(0, 9999);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let sent = 0;
  await runInBatches(
    members.map(({ id }) => async () => {
      if (!(await claimLogSlot(service, id, LOG_DAY, "announce", LOG_SLOT))) return;
      await sendPushToUser(
        id,
        {
          title: "Know a car meet near you?",
          body: "Share it on SORZA so the locals can find it. Set it to repeat once and it stays on Discover every week or month.",
          url: "/discover",
        },
        "updates",
      );
      sent += 1;
    }),
  );
  return NextResponse.json({ members: members.length, sent });
}
