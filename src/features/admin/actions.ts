"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/require-admin";
import { updateReportStatus, type Report } from "@/lib/db/reports";
import { deletePost } from "@/lib/db/posts";
import { deleteComment } from "@/lib/db/comments";
import { deleteVehicle, updateVehicle, type Vehicle } from "@/lib/db/vehicles";
import { getActiveBuild } from "@/lib/db/builds";
import { normalizeRejectionReason, rejectionPushBody } from "@/lib/validation/rejection-reason";
import { deleteShopReview } from "@/lib/db/shop-reviews";
import { deleteDailySubmission } from "@/lib/db/daily";
import { clearPeerRatingReason } from "@/lib/db/peer-ratings";
import { setUserBanned, setUserVerified, setUserFounder } from "@/lib/db/profiles";
import { updateBusinessProfile } from "@/lib/db/business-profiles";
import { createAuditLog } from "@/lib/db/audit-logs";
import { sendPushToUser } from "@/lib/push/send";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { insertAdminGrant } from "@/lib/db/points";
import { GIFT_MAX, giftSourceId, parseGiftAmount } from "@/lib/points/gift";
import { reviewShareProof } from "@/lib/db/share-proofs";
import { SHARE_BONUS, SHARE_BONUS_PATH } from "@/lib/promo/share-bonus";
import { isUuid } from "@/lib/validation/uuid";

/* Every action here is admin-only (requireAdmin), but its arguments still
 * arrive from the browser: ids have to be ids and statuses one of the
 * known ones before anything is written or logged. */
const REVIEW_STATUSES = ["approved", "rejected"] as const;
type ReviewStatus = (typeof REVIEW_STATUSES)[number];
const REMOVABLE_TARGETS = ["post", "comment", "vehicle", "shop_review", "daily_submission", "rating_reason", "profile"] as const;

function assertId(value: unknown): asserts value is string {
  if (!isUuid(value)) throw new Error("Invalid id.");
}

function assertReviewStatus(value: unknown): asserts value is ReviewStatus {
  if (!REVIEW_STATUSES.includes(value as ReviewStatus)) throw new Error("Invalid status.");
}

export async function dismissReportAction(reportId: string): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  assertId(reportId);
  await updateReportStatus(supabase, reportId, "dismissed");
  await createAuditLog(supabase, {
    actorId: userId,
    action: "report.dismissed",
    targetType: "report",
    targetId: reportId,
  });
  revalidatePath("/admin/reports");
}

export async function removeReportedContentAction(
  reportId: string,
  targetType: Report["target_type"],
  targetId: string,
): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  assertId(reportId);
  assertId(targetId);
  if (!(REMOVABLE_TARGETS as readonly string[]).includes(targetType)) throw new Error("Invalid report target.");

  if (targetType === "post") {
    await deletePost(supabase, targetId);
  } else if (targetType === "comment") {
    await deleteComment(supabase, targetId);
  } else if (targetType === "vehicle") {
    await deleteVehicle(supabase, targetId);
  } else if (targetType === "shop_review") {
    await deleteShopReview(supabase, targetId);
  } else if (targetType === "daily_submission") {
    await deleteDailySubmission(supabase, targetId);
  } else if (targetType === "rating_reason") {
    await clearPeerRatingReason(supabase, targetId);
  }
  // profile reports: no admin removal action built yet — the report can
  // still be dismissed/resolved below, content just isn't auto-deleted
  // (deliberately out of scope for this slice).

  await updateReportStatus(supabase, reportId, "reviewed");
  await createAuditLog(supabase, {
    actorId: userId,
    action: "report.content_removed",
    targetType,
    targetId,
    metadata: { reportId },
  });
  revalidatePath("/admin/reports");
}

/** Blocks the account from creating new posts/comments (enforced at the
 * RLS layer, see 0055_user_bans.sql) — doesn't touch login or delete
 * anything already posted. Meant to be paired with
 * removeReportedContentAction when a report is actually serious, not a
 * replacement for it. */
export async function banUserAction(userId: string): Promise<void> {
  const { supabase, userId: actorId } = await requireAdmin();
  assertId(userId);
  await setUserBanned(supabase, userId, true);
  await createAuditLog(supabase, {
    actorId,
    action: "user.banned",
    targetType: "profile",
    targetId: userId,
  });
  revalidatePath("/admin/reports");
  revalidatePath("/admin/users");
}

export async function unbanUserAction(userId: string): Promise<void> {
  const { supabase, userId: actorId } = await requireAdmin();
  assertId(userId);
  await setUserBanned(supabase, userId, false);
  await createAuditLog(supabase, {
    actorId,
    action: "user.unbanned",
    targetType: "profile",
    targetId: userId,
  });
  revalidatePath("/admin/reports");
  revalidatePath("/admin/users");
}

/** Grants/revokes the "Verified" checkmark — the account-level SORZA
 * badge (0038), distinct from parts.verified or vehicle ownership
 * verification. No self-service path exists for this at all; it's only
 * ever reachable through this admin action. */
export async function setUserVerifiedAction(userId: string, verified: boolean): Promise<void> {
  const { supabase, userId: actorId } = await requireAdmin();
  assertId(userId);
  if (typeof verified !== "boolean") throw new Error("Invalid value.");
  await setUserVerified(supabase, userId, verified);
  await createAuditLog(supabase, {
    actorId,
    action: verified ? "user.verified" : "user.unverified",
    targetType: "profile",
    targetId: userId,
  });
  revalidatePath("/admin/users");
}

/** Grants/revokes the "Founder & Owner" title (0063). By convention a
 * single-account badge — nothing in the schema enforces that, this admin
 * UI is what does. */
export async function setUserFounderAction(userId: string, isFounder: boolean): Promise<void> {
  const { supabase, userId: actorId } = await requireAdmin();
  assertId(userId);
  if (typeof isFounder !== "boolean") throw new Error("Invalid value.");
  await setUserFounder(supabase, userId, isFounder);
  await createAuditLog(supabase, {
    actorId,
    action: isFounder ? "user.founder_granted" : "user.founder_revoked",
    targetType: "profile",
    targetId: userId,
  });
  revalidatePath("/admin/users");
}

/** Approve or reject a new car for the leaderboard. A rejection can carry
 * a message for the owner: it's sent in the push and shown on their car
 * page, where a new cover photo sends the car back for review (0108).
 * Approving clears any old message. */
export async function setOwnershipVerificationStatusAction(
  vehicleId: string,
  status: "approved" | "rejected",
  rawReason?: string | null,
): Promise<{ error: string | null }> {
  const { supabase, userId } = await requireAdmin();
  if (!isUuid(vehicleId) || !REVIEW_STATUSES.includes(status)) return { error: "That car couldn't be found." };
  if (rawReason != null && typeof rawReason !== "string") return { error: "Invalid message." };
  const { reason, error: reasonError } = normalizeRejectionReason(status === "rejected" ? rawReason : null);
  if (reasonError) return { error: reasonError };

  // updateVehicle returns the full row, so no separate fetch is needed
  // to get owner_id/nickname/make/model for the push below.
  let vehicle: Vehicle;
  try {
    vehicle = await updateVehicle(supabase, vehicleId, {
      ownership_verification_status: status,
      ownership_rejection_reason: reason,
    });
  } catch (err) {
    // Migration 0108 not applied yet: still approve or reject, just
    // without storing the message (the push below still carries it).
    if (!isMissingColumnError(err)) throw err;
    vehicle = await updateVehicle(supabase, vehicleId, { ownership_verification_status: status });
  }
  await createAuditLog(supabase, {
    actorId: userId,
    action: status === "approved" ? "vehicle.verification_approved" : "vehicle.verification_rejected",
    targetType: "vehicle",
    targetId: vehicleId,
    ...(reason ? { metadata: { reason } } : {}),
  });
  revalidatePath("/admin/verifications");
  revalidatePath("/leaderboard");
  revalidatePath(`/garage/${vehicleId}`);

  const name = vehicle.nickname || `${vehicle.make} ${vehicle.model}`;
  if (status === "approved") {
    const build = await getActiveBuild(supabase, vehicleId);
    const rated = build?.ai_rating_score != null;
    await sendPushToUser(vehicle.owner_id, {
      title: "SORZA",
      body: rated
        ? `${name} is approved and on the leaderboard`
        : `${name} is approved. Rate it to get on the leaderboard`,
      url: `/garage/${vehicleId}`,
    }, "updates");
  } else {
    await sendPushToUser(vehicle.owner_id, {
      title: "SORZA",
      body: rejectionPushBody(name, reason),
      url: `/garage/${vehicleId}`,
    }, "updates");
  }
  return { error: null };
}

/** PostgREST's "that column doesn't exist" (schema cache or Postgres). */
function isMissingColumnError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | null;
  return e?.code === "PGRST204" || e?.code === "42703" || /ownership_rejection_reason/.test(e?.message ?? "");
}

export async function setBusinessVerificationStatusAction(
  businessProfileId: string,
  status: "approved" | "rejected",
): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  assertId(businessProfileId);
  assertReviewStatus(status);
  await updateBusinessProfile(supabase, businessProfileId, { verification_status: status });
  await createAuditLog(supabase, {
    actorId: userId,
    action: status === "approved" ? "business_profile.verification_approved" : "business_profile.verification_rejected",
    targetType: "business_profile",
    targetId: businessProfileId,
  });
  revalidatePath("/admin/business-verifications");
  revalidatePath("/discover");
}

/** Approves or turns down a Share SORZA proof (0146). Approving pays the
 * offer's points as an admin grant (once per person, by the ledger's
 * unique key) and tells them; turning it down tells them to try again. */
export async function reviewShareProofAction(proofId: string, status: "approved" | "rejected"): Promise<void> {
  const { supabase, userId } = await requireAdmin();
  assertId(proofId);
  assertReviewStatus(status);
  const proof = await reviewShareProof(supabase, proofId, { status, reviewerId: userId });
  if (!proof) return revalidatePath("/admin/share-proofs");

  const paid = status === "approved" && (await insertAdminGrant(createServiceRoleClient(), proof.user_id, SHARE_BONUS.id, SHARE_BONUS.points));
  await createAuditLog(supabase, {
    actorId: userId,
    action: status === "approved" ? "share_proof.approved" : "share_proof.rejected",
    targetType: "share_proof",
    targetId: proof.id,
    metadata: { userId: proof.user_id, pointsPaid: paid ? SHARE_BONUS.points : 0 },
  });
  if (paid) {
    await sendPushToUser(
      proof.user_id,
      { title: `+${SHARE_BONUS.points} Coins`, body: "Thanks for sharing SORZA. Your Coins are in.", url: SHARE_BONUS_PATH },
      "updates",
    ).catch(() => {});
  } else if (status === "rejected") {
    await sendPushToUser(
      proof.user_id,
      {
        title: "We couldn't confirm your SORZA post",
        body: "Send a screenshot that shows the post and your account name.",
        url: SHARE_BONUS_PATH,
      },
      "updates",
    ).catch(() => {});
  }
  revalidatePath("/admin/share-proofs");
}

/** Sends someone Coins by hand from their profile's menu (a creator
 * deal, a thank-you). Admins only; paid as a one-off admin grant with its
 * own source id, so each send pays. Returns the amount sent. */
export async function sendCoinsAction(recipientId: string, amountInput: number): Promise<number> {
  const { supabase, userId } = await requireAdmin();
  assertId(recipientId);
  const amount = parseGiftAmount(amountInput);
  if (amount === null) throw new Error(`Send between 1 and ${GIFT_MAX.toLocaleString("en-US")} Coins.`);

  const sourceId = giftSourceId(new Date(), crypto.randomUUID().slice(0, 8));
  const paid = await insertAdminGrant(createServiceRoleClient(), recipientId, sourceId, amount);
  if (!paid) throw new Error("Those Coins didn't go through. Try again.");

  await createAuditLog(supabase, {
    actorId: userId,
    action: "user.coins_sent",
    targetType: "profile",
    targetId: recipientId,
    metadata: { amount, sourceId },
  });
  await sendPushToUser(
    recipientId,
    { title: `+${amount.toLocaleString("en-US")} Coins`, body: "SORZA sent you Coins. They're in your balance now.", url: "/store" },
    "updates",
  ).catch(() => {});
  return amount;
}
