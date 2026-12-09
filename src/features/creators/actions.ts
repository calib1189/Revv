"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getProfileByUsername } from "@/lib/db/profiles";
import { getCreatorPartner, insertCreatorLedgerEntry, insertCreatorPartner } from "@/lib/db/creators";
import { createAuditLog } from "@/lib/db/audit-logs";
import { parseDollarsToCents, parsePercentToBps, parseRefCode } from "@/lib/creators/parse";
import { parseInviterInput } from "@/lib/invites/tiers";
import { formatCentsExact } from "@/lib/format/money";

export interface CreatorFormState {
  error: string | null;
  done: string | null;
}

const PATH = "/admin/creators";

/** Admin: put a creator on a revenue-share deal. */
export async function addCreatorAction(_prev: CreatorFormState, formData: FormData): Promise<CreatorFormState> {
  const { supabase, userId } = await requireAdmin();

  const username = parseInviterInput(String(formData.get("username") ?? ""));
  if (!username) return { error: "Enter the creator's SORZA username.", done: null };
  const profile = await getProfileByUsername(supabase, username);
  if (!profile) return { error: `There's no one on SORZA called @${username}.`, done: null };
  if (await getCreatorPartner(supabase, profile.id)) {
    return { error: `@${username} already has a deal.`, done: null };
  }

  const rawCode = String(formData.get("refCode") ?? "").trim();
  const refCode = rawCode ? parseRefCode(rawCode) : null;
  if (rawCode && !refCode) {
    return { error: "Invite codes are 3 to 24 letters, numbers or underscores.", done: null };
  }
  if (refCode && refCode !== username && (await getProfileByUsername(supabase, refCode))) {
    return { error: `@${refCode} is someone else's username, so it can't be an invite code.`, done: null };
  }

  const referral = parsePercentToBps(String(formData.get("referralShare") ?? ""));
  const sponsorship = parsePercentToBps(String(formData.get("sponsorshipShare") ?? ""));
  const merch = parsePercentToBps(String(formData.get("merchShare") ?? ""));
  if (referral === null || sponsorship === null || merch === null) {
    return { error: "Shares are percentages from 0 to 100.", done: null };
  }
  const months = Number(formData.get("months"));
  if (!Number.isInteger(months) || months < 1 || months > 120) {
    return { error: "Months is a whole number from 1 to 120.", done: null };
  }
  const notes = String(formData.get("notes") ?? "").trim().slice(0, 1000) || null;

  try {
    await insertCreatorPartner(supabase, {
      user_id: profile.id,
      ref_code: refCode && refCode !== username ? refCode : null,
      referral_share_bps: referral,
      referral_months: months,
      sponsorship_share_bps: sponsorship,
      merch_share_bps: merch,
      notes,
    });
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "23505") return { error: "That invite code is already taken.", done: null };
    throw err;
  }
  await createAuditLog(supabase, {
    actorId: userId,
    action: "creator.added",
    targetType: "profile",
    targetId: profile.id,
  });
  revalidatePath(PATH);
  return { error: null, done: `@${username} is now a creator partner.` };
}

/** Admin: record money earned outside invites (a credit), or money sent
 * to the creator (a payout). Append-only. */
export async function addLedgerEntryAction(_prev: CreatorFormState, formData: FormData): Promise<CreatorFormState> {
  const { supabase, userId } = await requireAdmin();

  const partnerId = String(formData.get("partnerId") ?? "");
  const kind = formData.get("kind");
  if (kind !== "credit" && kind !== "payout") return { error: "Pick credit or payout.", done: null };
  const cents = parseDollarsToCents(String(formData.get("amount") ?? ""));
  if (cents === null) return { error: "Enter an amount, like 12.50.", done: null };
  const note = String(formData.get("note") ?? "").trim().slice(0, 300);
  if (!note) {
    return {
      error: kind === "payout" ? "Say how it was paid, like \"Venmo, Dec 2026\"." : "Say what it's for.",
      done: null,
    };
  }
  if (!(await getCreatorPartner(supabase, partnerId))) return { error: "That creator has no deal.", done: null };

  await insertCreatorLedgerEntry(supabase, {
    partner_id: partnerId,
    kind,
    amount_cents: cents,
    note,
    created_by: userId,
  });
  await createAuditLog(supabase, {
    actorId: userId,
    action: kind === "payout" ? "creator.payout" : "creator.credit",
    targetType: "profile",
    targetId: partnerId,
  });
  revalidatePath(PATH);
  return { error: null, done: `${kind === "payout" ? "Payout" : "Credit"} of ${formatCentsExact(cents)} recorded.` };
}
