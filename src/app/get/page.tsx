import type { Metadata } from "next";
import { headers } from "next/headers";
import { GetAppPage } from "@/features/landing/get-app-page";
import { detectInAppBrowser } from "@/lib/in-app-browser";
import { isIosUserAgent } from "@/lib/app-store";
import { parseRefCode } from "@/lib/creators/parse";
import { getTopEntries } from "@/features/landing/top-entries";

export const metadata: Metadata = {
  title: { absolute: "Get SORZA: Rate Your Car with AI" },
  description: "Get your ride rated. Download SORZA on the App Store or Google Play.",
};

export default async function GetPage({ searchParams }: { searchParams: Promise<{ ref?: string | string[] }> }) {
  const userAgent = (await headers()).get("user-agent");
  const platform = isIosUserAgent(userAgent) ? "ios" : userAgent && /Android/i.test(userAgent) ? "android" : "other";
  const { ref } = await searchParams;
  const inviteCode = typeof ref === "string" ? parseRefCode(ref) : null;
  const topEntry = (await getTopEntries()).find((e) => e.heroUrl) ?? null;
  return (
    <GetAppPage inApp={detectInAppBrowser(userAgent)} platform={platform} inviteCode={inviteCode} topEntry={topEntry} />
  );
}
