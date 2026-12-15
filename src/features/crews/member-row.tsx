"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Avatar } from "@/features/feed/avatar";
import { ProgressRing } from "@/components/ui/progress-ring";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { rankForScore, tierColorVar } from "@/lib/rating/rank";
import { updateMemberRoleAction, removeMemberAction } from "@/features/crews/actions";
import type { CrewMember, CrewMemberRole } from "@/lib/db/crew-members";

const ROLE_LABELS: Record<CrewMemberRole, string> = {
  leader: "Leader",
  admin: "Admin",
  member: "Member",
};

/** Only Leader and Admin get a colored pill — Member is the common case,
 * and giving every row a badge would just be noise. Leader uses the
 * brand accent (the one role that actually controls the crew); Admin
 * gets a quieter neutral pill one step up from plain text. */
function RoleBadge({ role }: { role: CrewMemberRole }) {
  if (role === "member") {
    return <p className="text-[0.8125rem] text-muted">Member</p>;
  }
  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${
        role === "leader" ? "bg-accent/15 text-accent" : "bg-foreground/10 text-foreground"
      }`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

/** One row in the Members tab — identity, role, and management controls.
 * Their actual cars live on the Cars tab now, not duplicated here; this
 * stays a lean roster for leader/admin housekeeping. The avatar still
 * gets the same rank-ring treatment as everywhere else in the app (their
 * best build rating across their whole garage), so "who's actually good"
 * is visible at a glance even in the plain member list. Management
 * controls only render for a leader/admin viewer, and only on rows that
 * aren't the crew's owner — there's no ownership-transfer flow, so the
 * owner's role/membership can't be touched at all. */
export function MemberRow({
  crewId,
  member,
  username,
  avatarUrl,
  isVerified,
  bestScore,
  counts = false,
  canManage,
  viewerRole,
  isCrewOwner,
}: {
  crewId: string;
  member: CrewMember;
  username: string;
  avatarUrl: string | null;
  isVerified: boolean;
  bestScore: number | null;
  /** Their best build is one of the five that make up the crew score. */
  counts?: boolean;
  canManage: boolean;
  viewerRole: CrewMemberRole | null;
  isCrewOwner: boolean;
}) {
  const [role, setRole] = useState(member.role);
  const [removed, setRemoved] = useState(false);
  // Remove takes two taps: one stray tap shouldn't drop someone from the crew.
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  if (removed) return null;

  const canChangeRole = canManage && !isCrewOwner && (role !== "leader" || viewerRole === "leader");

  function handleRoleChange(next: CrewMemberRole) {
    const previous = role;
    setRole(next);
    setError(null);
    startTransition(async () => {
      try {
        await updateMemberRoleAction(member.id, crewId, next, previous);
      } catch {
        setRole(previous);
        setError("Couldn't change their role.");
      }
    });
  }

  function handleRemove() {
    if (!confirmingRemove) {
      setConfirmingRemove(true);
      return;
    }
    setConfirmingRemove(false);
    setRemoved(true);
    setError(null);
    startTransition(async () => {
      try {
        await removeMemberAction(member.id, crewId, member.user_id);
      } catch {
        setRemoved(false);
        setError("Couldn't remove them.");
      }
    });
  }

  // A row of the Members grouped list (crew-tabs.tsx draws the card and
  // hairlines).
  return (
    <div className="relative flex items-center gap-3 px-4 py-2.5">
      <Link href={`/u/${username}`} className="flex-shrink-0">
        {bestScore != null ? (
          <ProgressRing
            value={bestScore / 100}
            size={48}
            stroke={3}
            color={tierColorVar(rankForScore(bestScore))}
          >
            <Avatar username={username} avatarUrl={avatarUrl} className="h-10 w-10 text-sm" />
          </ProgressRing>
        ) : (
          <span className="flex h-12 w-12 items-center justify-center">
            <Avatar username={username} avatarUrl={avatarUrl} className="h-10 w-10 text-sm" />
          </span>
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/u/${username}`} className="flex items-center gap-1 text-[0.9375rem] font-semibold">
          <span className="truncate">{username}</span>
          {isVerified && <VerifiedBadge className="h-[15px] w-[15px]" />}
        </Link>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <RoleBadge role={role} />
          {bestScore != null && (
            <span className="numeral text-[0.75rem] text-muted">{bestScore.toFixed(2)}</span>
          )}
          {counts && (
            <span className="rounded-full bg-accent/12 px-1.5 py-px text-[0.6875rem] font-semibold text-accent">
              Counts
            </span>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-0.5 text-[0.75rem] text-danger">
            {error}
          </p>
        )}
      </div>

      {canManage && !isCrewOwner && (
        <div className="flex flex-shrink-0 items-center gap-2">
          {canChangeRole ? (
            <select
              value={role}
              onChange={(e) => handleRoleChange(e.target.value as CrewMemberRole)}
              aria-label={`Role for ${username}`}
              className="glass-inset h-9 rounded-[10px] px-2 text-[0.8125rem] text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <option value="member">Member</option>
              <option value="admin">Admin</option>
              {viewerRole === "leader" && <option value="leader">Leader</option>}
            </select>
          ) : null}
          <button
            type="button"
            className="-mr-1.5 flex h-11 items-center px-1.5 text-[0.8125rem] font-medium text-danger"
            onClick={handleRemove}
            onBlur={() => setConfirmingRemove(false)}
            aria-label={confirmingRemove ? `Confirm removing ${username}` : `Remove ${username}`}
          >
            {confirmingRemove ? "Confirm" : "Remove"}
          </button>
        </div>
      )}
    </div>
  );
}
