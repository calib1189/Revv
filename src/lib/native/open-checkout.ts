/**
 * Opens a Stripe checkout page. On the website that's a plain navigation.
 * In the iOS and Android apps it opens in the in-app browser sheet
 * (@capacitor/browser) instead: a navigation off sorza.net is handed to
 * Safari by Capacitor, where the person isn't signed in, so Stripe's
 * return to sorza.net landed them on the login page and it looked like
 * the app had logged them out. The sheet stays over the app; Stripe
 * returns to /checkout/done, whose "Back to SORZA" link (sorza://open)
 * closes the sheet and opens the right page in the app
 * (native-app-bridge.tsx).
 *
 * Returns "sheet" when it opened over the app (the page stays, so the
 * caller should stop its busy state), "page" when the page is leaving.
 */
export async function openCheckout(url: string): Promise<"sheet" | "page"> {
  const { Capacitor } = await import("@capacitor/core");
  if (Capacitor.isNativePlatform()) {
    const { Browser } = await import("@capacitor/browser");
    await Browser.open({ url });
    return "sheet";
  }
  window.location.assign(url);
  return "page";
}
