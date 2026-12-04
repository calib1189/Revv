"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getProfileByUserId } from "@/lib/db/profiles";
import { ensureConversationsWith } from "@/lib/db/conversations";
import { insertTextMessages } from "@/lib/db/messages";
import { createAuditLog } from "@/lib/db/audit-logs";
import { sendPushToUser } from "@/lib/push/send";
import { runInBatches } from "@/lib/push/afternoon";
import { validateMessageBody } from "@/lib/validation/message";
import { personalizeFounderDm } from "@/lib/admin/founder-dm";
import { loadFounderDmAudience } from "@/features/admin/load-founder-dm";

/** Sends the message as a DM from the signed-in admin to everyone they
 * haven't talked to yet (worked out again here, not trusted from the
 * page), then a normal new-message push to each. Safe to press twice:
 * the second time everyone already has the message, so nobody gets it
 * again. */
export async function sendFounderDmAction(template: string): Promise<{ error: string | null; sent: number }> {
  const bodyError = validateMessageBody(template);
  if (bodyError) return { error: bodyError, sent: 0 };

  let userId: string;
  try {
    ({ userId } = await requireAdmin());
  } catch {
    return { error: "Admin access required.", sent: 0 };
  }

  const service = createServiceRoleClient();
  let sent = 0;
  let pushTo: { id: string; conversationId: string }[] = [];
  try {
    const { recipients } = await loadFounderDmAudience(service, userId);
    if (recipients.length === 0) return { error: null, sent: 0 };

    const conversationByUser = await ensureConversationsWith(
      service,
      userId,
      recipients.map((r) => r.id),
    );
    const rows = recipients.flatMap((r) => {
      const conversationId = conversationByUser.get(r.id);
      const body = personalizeFounderDm(template, r);
      return conversationId && !validateMessageBody(body) ? [{ conversationId, senderId: userId, body, to: r.id }] : [];
    });
    await insertTextMessages(service, rows);
    sent = rows.length;
    pushTo = rows.map((r) => ({ id: r.to, conversationId: r.conversationId }));
  } catch {
    return { error: "Couldn't send them all. Press send again: anyone who already got it is skipped.", sent };
  }

  const sender = await getProfileByUserId(service, userId);
  await createAuditLog(service, {
    actorId: userId,
    action: "founder_dm.sent",
    metadata: { recipients: sent },
  }).catch(() => undefined);

  after(() =>
    runInBatches(
      pushTo.map((p) => () =>
        sendPushToUser(
          p.id,
          {
            title: "SORZA",
            body: `@${sender?.username ?? "SORZA"} sent you a message`,
            url: `/messages/${p.conversationId}`,
          },
          "messages",
        ),
      ),
    ),
  );

  revalidatePath("/admin/founder-dm");
  revalidatePath("/messages");
  return { error: null, sent };
}
