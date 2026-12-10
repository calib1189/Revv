import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { insertAdminGrant } from "@/lib/db/points";
import { sendPushToUser } from "@/lib/push/send";
import { runInBatches } from "@/lib/push/afternoon";
import { claimLogSlot } from "@/lib/daily/notify";
import { THANKS_300 } from "@/lib/promo/thanks-300";

export const runtime = "nodejs";

/** One-off, admin-only (2026-12-09): every account at the time SORZA hit
 * 300 users gets 300 Coins, an inbox notification and a push saying
 * thanks. The grant is unique per person (the ledger's own key) and the
 * notification and push only follow a new grant, so running it again
 * sends nobody anything twice. */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return new NextResponse("Not found", { status: 404 });
  const profile = await getProfileByUserId(await createClient(), user.id).catch(() => null);
  if (!profile?.is_admin) return new NextResponse("Not found", { status: 404 });

  const service = createServiceRoleClient();
  const { data: members, error } = await service.from("profiles").select("id, is_banned").range(0, 9999);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const people = members.filter((m) => !m.is_banned);

  let granted = 0;
  let pushed = 0;
  const failed: string[] = [];
  await runInBatches(
    people.map((person) => async () => {
      try {
        if (!(await insertAdminGrant(service, person.id, THANKS_300.id, THANKS_300.points))) return;
        granted += 1;
        await service.from("notifications").insert({
          user_id: person.id,
          kind: THANKS_300.kind,
          actor_id: null,
          target_type: "coins",
          target_id: null,
        });
        if (await claimLogSlot(service, person.id, THANKS_300.pushLogDay, "announce", 0)) {
          await sendPushToUser(person.id, THANKS_300.push, "updates");
          pushed += 1;
        }
      } catch {
        failed.push(person.id);
      }
    }),
  );
  return NextResponse.json({ accounts: people.length, granted, pushed, failed });
}
