import type { Metadata } from "next";
import Link from "next/link";
import { buttonClassName } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Back to SORZA",
  robots: { index: false },
};

/** Where TikTok sends people after "Post to TikTok" (TikTokSharePlugin in
 * ios/App/App/MainViewController.swift). On an iPhone with SORZA this is
 * a universal link, so the app opens and this page never shows. It only
 * shows when the link opens in a browser instead: then it offers the way
 * back. sorza://tiktok just brings the app to the front (the app ignores
 * the path). */
export default function TikTokReturnPage() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-5 py-16 text-center">
      <h1 className="text-balance text-[1.75rem] font-bold leading-tight tracking-[-0.03em]">Back to SORZA</h1>
      <p className="text-[0.9375rem] text-muted">Your score card went to TikTok. Open SORZA to keep going.</p>
      <a
        href="sorza://tiktok"
        className={buttonClassName("primary", "h-12 px-7 text-[1rem] font-semibold")}
      >
        Open SORZA
      </a>
      <Link href="/get" className="py-2 text-[0.875rem] font-semibold text-accent">
        Don&apos;t have the app? Get SORZA
      </Link>
    </div>
  );
}
