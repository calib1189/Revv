import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getReferralForInvitee } from "@/lib/db/referrals";
import { listVehiclesByOwner } from "@/lib/db/vehicles";
import { getProfileByUserId } from "@/lib/db/profiles";
import { insertAdminGrant, insertReferralPoints } from "@/lib/db/points";
import { INVITE_CHALLENGE, isInviteChallengeLive } from "@/lib/promo/invite-challenge";
import { REFERRAL_POINTS, referralGrants } from "@/lib/invites/rewards";
import { sendPushToUser } from "@/lib/push/send";

/**
 * Pays an invite's 50 + 50 points if it has earned them: the invited
 * person has a referral on record and has added a car. Safe to call any
 * number of times (the ledger's unique key); only the first time that
 * actually pays tells the inviter. Server-only: writes with the service
 * role, after checking the referral and the car itself.
 */
export async function payReferralIfEarned(inviteeId: string): Promise<void> {
  try {
    const admin = createServiceRoleClient();
    const [referral, cars] = await Promise.all([getReferralForInvitee(admin, inviteeId), listVehiclesByOwner(admin, inviteeId)]);
    const grants = referralGrants(referral, cars.length > 0);
    if (grants.length === 0 || !referral) return;
    const paid = await insertReferralPoints(admin, grants);
    if (paid === 0) return;
    // The invite challenge's bonus, once per inviter, while it runs.
    const challengePaid =
      isInviteChallengeLive(new Date()) &&
      (await insertAdminGrant(admin, referral.referrer_id, INVITE_CHALLENGE.id, INVITE_CHALLENGE.points).catch((err) => {
        console.error("Invite challenge bonus not paid:", err);
        return false;
      }));
    const invitee = await getProfileByUserId(admin, inviteeId).catch(() => null);
    const friend = `@${invitee?.username ?? "Your friend"}`;
    await sendPushToUser(
      referral.referrer_id,
      challengePaid
        ? {
            title: `+${REFERRAL_POINTS + INVITE_CHALLENGE.points} Coins`,
            body: `${friend} added their car. Invite challenge done: ${INVITE_CHALLENGE.points} bonus Coins on top of your ${REFERRAL_POINTS}.`,
            url: "/invite",
          }
        : {
            title: `+${REFERRAL_POINTS} Coins`,
            body: `${friend} added their car, so your invite paid off. They got ${REFERRAL_POINTS} too.`,
            url: "/invite",
          },
      "follows",
    );
  } catch (err) {
    // A reward that fails to pay is retried the next time either trigger
    // runs (naming the inviter, adding a car); never a reason to fail them.
    console.error("Referral reward not paid:", err);
  }
}
