"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";

/** Log in / Sign up in the signed-out header, minus the one for the
 * page you're already on. */
export function AuthHeaderActions() {
  const pathname = usePathname();
  const onLogin = pathname === "/login";
  const onSignup = pathname === "/signup";
  return (
    <div className="flex items-center gap-2">
      {!onLogin && (
        <Link href="/login">
          <Button variant="ghost" className="px-3 py-1.5 text-sm">
            Log in
          </Button>
        </Link>
      )}
      {!onSignup && (
        <Link href="/signup">
          <Button className="px-3 py-1.5 text-sm">Sign up</Button>
        </Link>
      )}
    </div>
  );
}
