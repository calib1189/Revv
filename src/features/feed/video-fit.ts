/** Whether a feed video fills the screen edge to edge (like TikTok) or
 * shows whole on black. A phone-shot, tall video fills, trimming only a
 * sliver at the sides; anything whose shape is far from the screen's
 * (sideways, square, 3:4) shows whole, so nothing important gets cut. */
export function videoFillsScreen(videoRatio: number, screenRatio: number): boolean {
  if (!(videoRatio > 0) || !(screenRatio > 0)) return false;
  return videoRatio < 1 && Math.abs(videoRatio / screenRatio - 1) <= 0.3;
}
