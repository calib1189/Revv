/** The sign-in screens' backdrop — a looping muted video (cars being built
 * and driven), scaled down and re-encoded for the web (the source was a
 * 65MB 4K clip; this is a 540x960, 24fps, ~1.4MB re-encode — it sits
 * under a heavy dark scrim, so extra resolution was never visible, only
 * downloaded by every first-time visitor).
 * No poster/fallback image — just the video. Respects
 * prefers-reduced-motion by hiding it via CSS (see globals.css), which
 * falls back to the plain dark page background, not a still image.
 * muted+playsInline is required for mobile Safari/Chrome to autoplay
 * at all. */
export function AuthBackground() {
  // A band across the top of the screen, not the whole page: the title
  // sits where it fades and every field below it is on the plain page.
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[62svh] overflow-hidden bg-background">
      <video
        className="auth-video h-full w-full object-cover opacity-70"
        src="/video/auth-bg.mp4"
        autoPlay
        muted
        loop
        playsInline
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background from-[18%] via-background/70 via-[55%] to-background/30" />
    </div>
  );
}
