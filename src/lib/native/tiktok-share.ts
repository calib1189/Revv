"use client";

// "Post to TikTok" in the iPhone app. TikTok doesn't list itself in the
// iOS share sheet, so the native half (TikTokSharePlugin in
// ios/App/App/MainViewController.swift) saves the score card to Photos
// and hands it to TikTok's editor through Share Kit, or just opens TikTok
// when Share Kit can't start. Builds from before it existed, Android and
// the web don't have it: there, the button uses the share sheet.

export interface TikTokOpenResult {
  saved: boolean;
  opened: boolean;
  /** True when the card went straight into TikTok's editor (Share Kit,
   * builds from 1.5); false or missing when TikTok was only opened. */
  direct?: boolean;
  /** Why it stopped: "download", "photos" (access refused) or "save". */
  reason?: string;
}

interface TikTokSharePlugin {
  saveAndOpen(options: { url: string }): Promise<TikTokOpenResult>;
}

export async function hasNativeTikTokShare(): Promise<boolean> {
  try {
    const { Capacitor } = await import("@capacitor/core");
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("TikTokShare");
  } catch {
    return false;
  }
}

/** Saves the card at `url` (absolute, https) to Photos and opens TikTok. */
export async function saveCardAndOpenTikTok(url: string): Promise<TikTokOpenResult> {
  const { registerPlugin } = await import("@capacitor/core");
  // Kept in this function, never returned from an async one: a Capacitor
  // plugin proxy answers `then`, so awaiting it would hang (see push.ts).
  const plugin = registerPlugin<TikTokSharePlugin>("TikTokShare");
  return plugin.saveAndOpen({ url });
}
