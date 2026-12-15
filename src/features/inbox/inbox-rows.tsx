import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/features/feed/avatar";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { relativeTime } from "@/lib/format/relative-time";

/** The inbox's rows (app/messages/page.tsx), laid out like iMessage's
 * list: the name and the time on one line, where things stand under it,
 * and a hairline between rows that starts where the text does. */

export function Chip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`pressable flex h-9 flex-shrink-0 items-center gap-1.5 rounded-full px-4 text-[0.875rem] font-semibold transition-colors duration-200 ${
        active ? "bg-foreground text-background" : "bg-foreground/[0.07] text-foreground/85"
      }`}
    >
      {label}
      {count > 0 && <span className={`numeral ${active ? "text-background/60" : "text-muted"}`}>{count}</span>}
    </Link>
  );
}

function RowShell({
  href,
  leading,
  title,
  at,
  line,
  unread,
  trailing,
}: {
  href: string;
  leading: ReactNode;
  title: ReactNode;
  at: string | null;
  line: ReactNode;
  unread: boolean;
  trailing?: ReactNode;
}) {
  return (
    <li className="group relative">
      <Link
        href={href}
        className="flex items-center gap-3.5 px-4 py-2.5 transition-colors duration-150 active:bg-foreground/[0.06]"
      >
        <span className="flex-shrink-0">{leading}</span>
        <span className="relative min-w-0 flex-1 py-1">
          <span className="flex items-baseline gap-2">
            <span className={`flex min-w-0 flex-1 items-center gap-1 text-[1rem] ${unread ? "font-bold" : "font-semibold"}`}>
              {title}
            </span>
            {at && (
              <span
                className={`numeral flex-shrink-0 text-[0.8125rem] font-normal ${unread ? "text-foreground" : "text-muted"}`}
                suppressHydrationWarning
              >
                {relativeTime(at).replace(/ ago$/, "")}
              </span>
            )}
          </span>
          <span className="mt-0.5 flex items-center gap-2">
            <span
              className={`min-w-0 flex-1 truncate text-[0.875rem] ${unread ? "font-medium text-foreground" : "text-muted"}`}
            >
              {line}
            </span>
            {trailing}
          </span>
        </span>
      </Link>
      {/* Hairline from the text's left edge, hidden under the last row. */}
      <span aria-hidden className="absolute bottom-0 left-[5.25rem] right-0 h-px bg-border/70 group-last:hidden" />
    </li>
  );
}

export function PinnedRow({
  href,
  icon,
  iconClass,
  title,
  line,
  unread,
  at,
}: {
  href: string;
  icon: ReactNode;
  iconClass: string;
  title: string;
  line: string;
  unread: number;
  at: string | null;
}) {
  return (
    <RowShell
      href={href}
      leading={<span className={`flex h-[3.25rem] w-[3.25rem] items-center justify-center rounded-full ${iconClass}`}>{icon}</span>}
      title={<span className="truncate">{title}</span>}
      at={at}
      line={line}
      unread={unread > 0}
      trailing={
        unread > 0 ? (
          <span className="numeral flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null
      }
    />
  );
}

export function ConversationRow({
  href,
  username,
  name,
  verified,
  avatarUrl,
  status,
  at,
}: {
  href: string;
  username: string;
  name: string;
  verified: boolean;
  avatarUrl: string | null;
  status: { text: string; unread: boolean };
  at: string | null;
}) {
  return (
    <RowShell
      href={href}
      leading={<Avatar username={username} avatarUrl={avatarUrl} className="h-[3.25rem] w-[3.25rem] text-lg" />}
      title={
        <>
          <span className="truncate">{name}</span>
          {verified && <VerifiedBadge className="h-4 w-4 flex-shrink-0" />}
        </>
      }
      at={at}
      line={status.text}
      unread={status.unread}
      trailing={status.unread ? <span aria-label="Unread" className="h-2.5 w-2.5 flex-shrink-0 rounded-full bg-accent" /> : null}
    />
  );
}
