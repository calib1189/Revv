import type { ReactNode } from "react";

/** The one empty state for the whole app, drawn the way iOS draws
 * "nothing here yet": a large quiet glyph, a short bold title, one line
 * of guidance, and an optional action. The glyph is muted, not accent:
 * red is kept for the action and for live state, and an empty screen is
 * neither. Set `card` to put it on a raised surface; leave it off inside
 * a tab or list that already has one. */
export function EmptyState({
  title,
  body,
  icon,
  action,
  card = false,
  className = "",
}: {
  title: string;
  body?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  card?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center px-6 text-center ${
        card ? "glass-raised rounded-[24px] py-12" : "py-16"
      } ${className}`}
    >
      {icon && (
        <span className="mb-4 flex h-12 w-12 items-center justify-center text-muted/80 [&>svg]:h-10 [&>svg]:w-10 [&>svg]:[stroke-width:1.5]">
          {icon}
        </span>
      )}
      <p className="text-balance text-[1.1875rem] font-bold tracking-[-0.02em]">{title}</p>
      {body && (
        <p className="mt-1.5 max-w-[17.5rem] text-pretty text-[0.9375rem] leading-snug text-muted">{body}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
