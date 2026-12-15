import Link from "next/link";
import { AuthCard, MailGlyph } from "@/features/auth/auth-card";
import { buttonClassName } from "@/components/ui/button";

export const metadata = { title: "Check your email" };

export default function CheckEmailPage() {
  return (
    <AuthCard
      icon={<MailGlyph />}
      title="Check your email"
      subtitle="We sent you a confirmation link. Open it to finish setting up your account, then log in."
    >
      <Link href="/login" className={buttonClassName("primary", "h-12 w-full text-[1rem] font-semibold")}>
        Log In
      </Link>
    </AuthCard>
  );
}
