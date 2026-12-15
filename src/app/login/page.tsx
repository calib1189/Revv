import { AuthCard } from "@/features/auth/auth-card";
import { SignInForm } from "@/features/auth/sign-in-form";
import { BackToAccountButton } from "@/features/auth/account-switcher";
import { listOtherAccounts } from "@/features/auth/other-accounts";
import { SupabaseNotConfigured } from "@/components/ui/supabase-not-configured";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { getCurrentUser } from "@/lib/auth/get-user";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; add?: string }>;
}) {
  const { next, add } = await searchParams;
  const configured = isSupabaseConfigured();

  // Reached from "Add account": the account they came from is set aside,
  // not signed out, so offer the way back.
  const addingAccount = add === "1" && configured;
  const previous =
    addingAccount && !(await getCurrentUser())
      ? (await listOtherAccounts(await createClient(), null)).accounts[0]
      : undefined;

  return (
    <AuthCard
      title={addingAccount ? "Add an account" : "Welcome back"}
      subtitle={
        addingAccount ? "Log in to another garage. You'll stay signed in to both." : "Log in to your garage."
      }
    >
      {configured ? <SignInForm next={next} /> : <SupabaseNotConfigured />}
      {previous && <BackToAccountButton account={previous} />}
    </AuthCard>
  );
}
