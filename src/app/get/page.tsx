import type { Metadata } from "next";
import { headers } from "next/headers";
import { GetAppPage } from "@/features/landing/get-app-page";
import { detectInAppBrowser } from "@/lib/in-app-browser";
import { isIosUserAgent } from "@/lib/app-store";

export const metadata: Metadata = {
  title: { absolute: "Get SORZA: Rate Your Car with AI" },
  description: "Get your ride rated. Download SORZA on the App Store or Google Play.",
};

export default async function GetPage() {
  const userAgent = (await headers()).get("user-agent");
  const platform = isIosUserAgent(userAgent) ? "ios" : userAgent && /Android/i.test(userAgent) ? "android" : "other";
  return <GetAppPage inApp={detectInAppBrowser(userAgent)} platform={platform} />;
}
