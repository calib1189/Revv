"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireConfirmedUser as requireUser } from "@/lib/auth/require-confirmed-user";
import { getOrCreateConversation, getConversationById } from "@/lib/db/conversations";
import { sendMessage, markConversationRead } from "@/lib/db/messages";
import { validateMessageBody } from "@/lib/validation/message";
import { parseGifFromForm } from "@/lib/gifs";
import { parseAttachmentFromForm } from "@/lib/messages/attachment";
import { getProfileByUserId } from "@/lib/db/profiles";
import { sendPushToUser } from "@/lib/push/send";

export async function startConversationAction(
  otherUserId: string,
): Promise<{ error?: string }> {
  const { supabase, user } = await requireUser();
  if (user.id === otherUserId) return { error: "You can't message yourself." };

  let conversationId: string;
  try {
    const conversation = await getOrCreateConversation(
      supabase,
      user.id,
      otherUserId,
    );
    conversationId = conversation.id;
  } catch {
    return { error: "Couldn't start that conversation." };
  }

  redirect(`/messages/${conversationId}`);
}

export interface SendMessageState {
  error: string | null;
}

export async function sendMessageAction(
  conversationId: string,
  _prevState: SendMessageState,
  formData: FormData,
): Promise<SendMessageState> {
  const body = String(formData.get("body") ?? "");
  const gif = parseGifFromForm(formData);
  if (gif === "invalid") return { error: "Couldn't send that GIF." };

  const { supabase, user } = await requireUser();
  const attachment = parseAttachmentFromForm(formData, conversationId, user.id);
  if (attachment === "invalid") return { error: "Couldn't send that." };
  if (!gif && !attachment) {
    const error = validateMessageBody(body);
    if (error) return { error };
  }

  try {
    await sendMessage(supabase, conversationId, user.id, body.trim(), gif, attachment);
  } catch {
    return {
      error: attachment
        ? attachment.kind === "image"
          ? "Couldn't send that photo."
          : "Couldn't send that voice message."
        : "Couldn't send that message.",
    };
  }

  after(async () => {
    const conversation = await getConversationById(supabase, conversationId);
    if (!conversation) return;
    const otherUserId =
      conversation.user_a_id === user.id ? conversation.user_b_id : conversation.user_a_id;
    const actor = await getProfileByUserId(supabase, user.id);
    await sendPushToUser(otherUserId, {
      title: "SORZA",
      body: `@${actor?.username ?? "Someone"} sent you ${gif ? "a GIF" : attachment?.kind === "image" ? "a photo" : attachment?.kind === "audio" ? "a voice message" : "a message"}`,
      url: `/messages/${conversationId}`,
    }, "messages");
  });

  revalidatePath(`/messages/${conversationId}`);
  revalidatePath("/messages");
  return { error: null };
}

export async function markConversationReadAction(
  conversationId: string,
): Promise<void> {
  const { supabase, user } = await requireUser();
  await markConversationRead(supabase, conversationId, user.id);
  revalidatePath("/messages");
}
