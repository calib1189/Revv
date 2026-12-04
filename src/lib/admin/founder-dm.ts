/*
 * Founder DM: one message, sent as a real DM from the signed-in admin's
 * own account to everyone they haven't talked to yet. Someone counts as
 * talked to once a conversation with them has at least one message, so
 * sending it again only reaches people who joined (or were skipped) since.
 */

export const FOUNDER_DM_NAME_TOKEN = "{name}";

export const FOUNDER_DM_DEFAULT = `Hey {name}, it's Calib, the founder of SORZA. I built this app myself and wanted to reach out personally. How are you liking it so far? Anything you love, anything that bugs you, or anything you wish it did? I read every reply.`;

/** Everyone who should get it: not the sender, not banned, not someone
 * they've already talked to, and nobody on either side of a block. */
export function founderDmRecipients(input: {
  senderId: string;
  profiles: { id: string; is_banned: boolean }[];
  talkedTo: ReadonlySet<string>;
  blocked: ReadonlySet<string>;
}): string[] {
  return input.profiles
    .filter(
      (p) =>
        p.id !== input.senderId && !p.is_banned && !input.talkedTo.has(p.id) && !input.blocked.has(p.id),
    )
    .map((p) => p.id);
}

/** The message as one person sees it: {name} becomes their display name,
 * or their username when they haven't set one. */
export function personalizeFounderDm(template: string, person: { username: string; display_name: string | null }): string {
  const name = person.display_name?.trim() || person.username;
  return template.split(FOUNDER_DM_NAME_TOKEN).join(name).trim();
}
