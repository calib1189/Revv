import Link from "next/link";
import type { ReactNode } from "react";
import { CompassIcon } from "@/components/ui/icons";
import { buttonClassName } from "@/components/ui/button";

/** The one "doesn't exist" screen, used by every not-found.tsx. Same
 * anatomy as ErrorState and EmptyState. */
export function NotFoundState({
  title = "Wrong turn",
  body = "This page doesn't exist, or it moved.",
  icon = <CompassIcon />,
  href = "/feed",
  cta = "Back to Feed",
}: {
  title?: string;
  body?: string;
  icon?: ReactNode;
  href?: string;
  cta?: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center px-6 py-24 text-center">
      <span className="flex h-12 w-12 items-center justify-center text-muted/80 [&>svg]:h-11 [&>svg]:w-11 [&>svg]:[stroke-width:1.5]">
        {icon}
      </span>
      <h1 className="mt-5 text-balance text-[1.5rem] font-bold tracking-[-0.025em]">{title}</h1>
      <p className="mt-2 text-pretty text-[0.9375rem] leading-snug text-muted">{body}</p>
      <Link href={href} className={buttonClassName("primary", "mt-7 h-12 min-w-[10rem] px-7 text-[0.9375rem] font-semibold")}>
        {cta}
      </Link>
    </div>
  );
}
