import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth/get-user";
import { QuickRate } from "@/features/quick-rate/quick-rate";

export const metadata: Metadata = {
  title: { absolute: "Rate My Car: Free AI Car Rating | SORZA" },
  description: "Upload one photo of your car and get a SORZA score out of 100 in seconds. Free, no sign-up.",
  alternates: { canonical: "/rate" },
  openGraph: {
    title: "What does your car score?",
    description: "One photo, a real AI score out of 100. Free, no sign-up.",
  },
};

export default async function RatePage() {
  const user = await getCurrentUser();
  return <QuickRate signedIn={!!user} />;
}
