/** One shared page-scroll lock for everything that covers the screen
 * (sheets, the photo viewer, the Pulse). Counted, like useHideBottomNav:
 * each overlay used to save body.style.overflow on open and put that
 * value back on close, so two overlays closing out of order (a Sheet
 * closed under an announcement or photo that opened after it) restored
 * the second one's saved "hidden" last and left the page locked. That
 * also turns pull-to-refresh off app-wide (pull-to-refresh.tsx skips
 * while body overflow is hidden) until the app reloads.
 *
 * Returns the unlock. Calling it twice is harmless. */
let locks = 0;
let saved = "";

export function lockPageScroll(): () => void {
  if (typeof document === "undefined") return () => {};
  if (locks === 0) {
    saved = document.body.style.overflow;
    document.body.style.overflow = "hidden";
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) document.body.style.overflow = saved === "hidden" ? "" : saved;
  };
}
