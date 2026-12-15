/** The arena's shape while it loads: one full-height panel, as the
 * battle itself fills the screen (battle-page-body, battleScreenHeight). */
export default function BattleLoading() {
  return (
    <div className="mx-auto w-full max-w-xl" aria-busy="true" aria-label="Loading">
      <div
        className="w-full animate-pulse bg-surface"
        style={{ height: "max(560px, calc(100dvh - 3.5rem - env(safe-area-inset-top) - var(--bottom-nav-h)))" }}
      />
    </div>
  );
}
