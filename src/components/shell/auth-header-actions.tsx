"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonClassName } from "@/components/ui/button";

/** Log in / Sign up in the signed-out header, minus the one for the
 * page you're already on. */
export function AuthHeaderActions() {
  const pathname = usePathname();
  const onLogin = pathname === "/login";
  const onSignup = pathname === "/signup";
  return (
    <div className="flex items-center gap-2">
      {!onLogin && (
        <Link href="/login" className={buttonClassName("ghost", "h-9 px-3.5 py-0 text-sm")}>
          Log in
        </Link>
      )}
      {!onSignup && (
        <Link href="/signup" className={buttonClassName("primary", "h-9 px-3.5 py-0 text-sm font-semibold")}>
          Sign up
        </Link>
      )}
    </div>
  );
}
