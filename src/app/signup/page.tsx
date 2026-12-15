import { AuthCard } from "@/features/auth/auth-card";
import { SignUpForm } from "@/features/auth/sign-up-form";
import { SupabaseNotConfigured } from "@/components/ui/supabase-not-configured";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const metadata = { title: "Sign up" };

export default function SignUpPage() {
  return (
    <AuthCard title="Create your account" subtitle="Log your build. Get it rated.">
      {isSupabaseConfigured() ? <SignUpForm /> : <SupabaseNotConfigured />}
    </AuthCard>
  );
}
