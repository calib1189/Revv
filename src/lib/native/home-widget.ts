"use client";

// Tells the iPhone home screen widget (ios/App/SorzaWidget) which car to
// show. The native half is HomeWidgetPlugin in
// ios/App/App/MainViewController.swift, which saves the car into the
// App Group the widget reads and asks iOS to redraw it. The widget then
// fetches that car's score and rank itself, from /api/widget/car/[id].
// Builds from before the widget existed don't have the plugin, and on
// those (and on the web and Android) this does nothing.

interface HomeWidgetPlugin {
  setCar(options: { vehicleId: string | null; vehicleIds: string[]; siteUrl: string }): Promise<void>;
}

/** Re-checked at most this often when the app comes back to the front. */
const RESYNC_MS = 10 * 60 * 1000;
let lastSyncAt = 0;

/** Best-effort: a widget that's a few minutes stale must never get in the
 * way of the app. */
export function syncHomeWidget(signedIn: boolean, force = false) {
  const now = Date.now();
  if (!force && now - lastSyncAt < RESYNC_MS) return;
  lastSyncAt = now;
  void (async () => {
    try {
      const { Capacitor, registerPlugin } = await import("@capacitor/core");
      if (Capacitor.getPlatform() !== "ios" || !Capacitor.isPluginAvailable("HomeWidget")) return;
      let vehicleId: string | null = null;
      let vehicleIds: string[] = [];
      if (signedIn) {
        const response = await fetch("/api/widget/mine", { cache: "no-store" });
        // A failed lookup leaves the widget as it was rather than
        // blanking it.
        if (!response.ok) return;
        const body = (await response.json()) as { vehicleId?: unknown; vehicleIds?: unknown };
        vehicleId = typeof body.vehicleId === "string" ? body.vehicleId : null;
        vehicleIds = Array.isArray(body.vehicleIds) ? body.vehicleIds.filter((id): id is string => typeof id === "string") : [];
      }
      // Kept in this function, never returned from an async one: a
      // Capacitor plugin proxy answers `then` (see loadPlugin in ./push.ts).
      const plugin = registerPlugin<HomeWidgetPlugin>("HomeWidget");
      await plugin.setCar({ vehicleId, vehicleIds, siteUrl: window.location.origin });
    } catch {
      // Best-effort only.
    }
  })();
}
