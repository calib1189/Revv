import { describe, expect, it } from "vitest";
import {
  INVITE_CHALLENGE,
  inviteChallengeLastDay,
  inviteChallengePushPayload,
  isInviteChallengeLive,
  isInviteChallengePushDue,
} from "@/lib/promo/invite-challenge";

describe("invite challenge", () => {
  it("runs from its start through 11:59pm ET Dec 9", () => {
    expect(isInviteChallengeLive(new Date("2026-12-06T23:59:59Z"))).toBe(false);
    expect(isInviteChallengeLive(new Date("2026-12-07T00:00:00Z"))).toBe(true);
    expect(isInviteChallengeLive(new Date("2026-12-10T04:59:59Z"))).toBe(true);
    expect(isInviteChallengeLive(new Date("2026-12-10T05:00:00Z"))).toBe(false);
  });

  it("stops pushing in its last day", () => {
    expect(isInviteChallengePushDue(new Date("2026-12-08T03:00:00Z"))).toBe(true);
    expect(isInviteChallengePushDue(new Date("2026-12-09T06:00:00Z"))).toBe(false);
    expect(isInviteChallengePushDue(new Date("2026-12-30T18:00:00Z"))).toBe(false);
  });

  it("names the last day and the reward in the push, and opens the invite page", () => {
    expect(inviteChallengeLastDay()).toBe("Dec 9");
    const push = inviteChallengePushPayload();
    expect(push.title).toContain(String(INVITE_CHALLENGE.points));
    expect(push.body).toContain("Dec 9");
    expect(push.body).toContain(String(INVITE_CHALLENGE.points));
    expect(push.url).toBe("/invite");
  });
});
