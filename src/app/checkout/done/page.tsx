import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/get-user";
import { AuthCard } from "@/features/auth/auth-card";
import { buttonClassName } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { checkoutReturnPath } from "@/lib/billing/checkout-return";

export const metadata = { title: "Checkout", robots: { index: false } };

/** Where Stripe sends a buyer back to. Signed in (the website), they go
 * straight to the page the order came from. Signed out, which is the
 * app's in-app browser sheet (it has no SORZA session) or another browser,
 * they get the outcome and a way back into the app, never a login screen
 * that reads as "you've been logged out". */
export default async function CheckoutDonePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : null);
  const outcome = one(q.s);
  const path = checkoutReturnPath(one(q.item), outcome, one(q.car)) ?? "/feed";
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(path);

  const ordered = outcome === "ordered";
  return (
    <AuthCard
      icon={ordered ? <CheckIcon /> : undefined}
      title={ordered ? "Order placed" : "Checkout canceled"}
      subtitle={
        ordered
          ? "Thanks! It's printed to order and you'll get an email when it ships. Ordered in the SORZA app? You're still signed in there."
          : "Nothing was charged. Ordered in the SORZA app? You're still signed in there."
      }
    >
      <div className="flex flex-col gap-3">
        <a href={`sorza://open?to=${encodeURIComponent(path)}`} className={buttonClassName("primary", "h-12 w-full text-[1rem] font-semibold")}>
          Back to SORZA
        </a>
        <a href={path} className="text-center text-[0.875rem] text-muted underline-offset-4 hover:underline">
          Continue on sorza.net
        </a>
      </div>
    </AuthCard>
  );
}
