import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron/authorize";
import { notifyAdminsOfNewAccount } from "@/lib/admin/notify-new-account";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Called by the database when a profile row is created (0148), with
 * the same CRON_SECRET the scheduled jobs use. Pushes the admins that
 * someone just made an account. */
export async function POST(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body: unknown = await request.json().catch(() => null);
  const userId = body && typeof body === "object" && "user_id" in body ? body.user_id : null;
  if (typeof userId !== "string" || !UUID.test(userId)) {
    return NextResponse.json({ error: "user_id required" }, { status: 400 });
  }
  await notifyAdminsOfNewAccount(userId);
  return NextResponse.json({ ok: true });
}
