"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setUserVerifiedAction, setUserFounderAction } from "@/features/admin/actions";
import { BanUserButton } from "@/features/admin/ban-user-button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { Avatar } from "@/features/feed/avatar";
import { AdminButton, ErrorText } from "@/features/admin/review-ui";

export interface UserRowData {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  /** When the account was made, already formatted ("Nov 3, 2026") — done
   * on the server so the server and browser renders can't disagree. */
  joinedLabel: string;
  /** "Last active 3h ago" / "No activity yet", formatted on the server;
   * null when it couldn't be looked up. */
  lastActiveLabel: string | null;
  isVerified: boolean;
  isFounder: boolean;
  isBanned: boolean;
  isAdmin: boolean;
}

function Tag({ children, tone }: { children: React.ReactNode; tone: "danger" | "accent" | "muted" }) {
  const toneClass =
    tone === "danger" ? "bg-danger/15 text-danger" : tone === "accent" ? "bg-accent/15 text-accent" : "bg-foreground/[0.08] text-muted";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${toneClass}`}>{children}</span>
  );
}

export function UserRow({ data }: { data: UserRowData }) {
  const [isPending, startTransition] = useTransition();
  const [isVerified, setIsVerified] = useState(data.isVerified);
  const [isFounder, setIsFounder] = useState(data.isFounder);
  const [confirmingFounder, setConfirmingFounder] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <li className="flex flex-col gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
      <Link href={`/admin/users/${data.userId}`} className="flex min-w-0 items-center gap-3">
        <Avatar username={data.username} avatarUrl={data.avatarUrl} className="h-11 w-11 flex-shrink-0 text-base" />
        <div className="min-w-0">
          <p className="flex items-center gap-1 truncate text-[0.9375rem] font-semibold">
            <span className="truncate">{data.displayName || `@${data.username}`}</span>
            {isVerified && <VerifiedBadge className="h-4 w-4 flex-shrink-0" />}
          </p>
          <p className="truncate text-[0.8125rem] text-muted">
            {data.displayName ? `@${data.username} · ` : ""}Joined {data.joinedLabel}
          </p>
          {data.lastActiveLabel && (
            <p className="truncate text-[0.8125rem] text-muted">{data.lastActiveLabel}</p>
          )}
          {(isFounder || data.isBanned || data.isAdmin) && (
            <div className="mt-1 flex flex-wrap gap-1">
              {data.isAdmin && <Tag tone="accent">Admin</Tag>}
              {isFounder && <Tag tone="muted">Founder &amp; Owner</Tag>}
              {data.isBanned && <Tag tone="danger">Banned</Tag>}
            </div>
          )}
        </div>
      </Link>

      <div className="flex flex-shrink-0 flex-col items-start gap-1.5 pl-14 sm:items-end sm:pl-0">
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <AdminButton
            tone="neutral"
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                try {
                  await setUserVerifiedAction(data.userId, !isVerified);
                  setIsVerified(!isVerified);
                } catch {
                  setError("Didn't save. Try again.");
                }
              })
            }
          >
            {isVerified ? "Remove verified" : "Verify"}
          </AdminButton>

          {confirmingFounder ? (
            <>
              <span className="text-[0.875rem] text-danger">
                {isFounder ? "Remove Founder & Owner?" : "Grant Founder & Owner?"}
              </span>
              <AdminButton
                tone="danger"
                disabled={isPending}
                onClick={() =>
                  startTransition(async () => {
                    setError(null);
                    try {
                      await setUserFounderAction(data.userId, !isFounder);
                      setIsFounder(!isFounder);
                      setConfirmingFounder(false);
                    } catch {
                      setError("Didn't save. Try again.");
                    }
                  })
                }
              >
                Confirm
              </AdminButton>
              <AdminButton tone="quiet" disabled={isPending} onClick={() => setConfirmingFounder(false)}>
                Cancel
              </AdminButton>
            </>
          ) : (
            <AdminButton tone="neutral" disabled={isPending} onClick={() => setConfirmingFounder(true)}>
              {isFounder ? "Remove founder" : "Make founder"}
            </AdminButton>
          )}

          {/* Not offered on admin accounts — that would include your own,
              and admin access is only ever granted through the database, so
              it's not something to undo with one tap here. */}
          {!data.isBanned && !data.isAdmin && <BanUserButton userId={data.userId} />}
        </div>
        {error && <ErrorText>{error}</ErrorText>}
      </div>
    </li>
  );
}
