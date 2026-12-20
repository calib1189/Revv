// A navigation that waits on the network (an upload, a server action)
// can finish seconds after the tap. By then the person may have moved
// on; sending them to the result anyway yanks them off whatever they're
// looking at now. These guards let the late navigation through only if
// they're still on the page that started it.

/** The page on screen right now: the address bar's path, which the tab
 * pager also keeps current (it swaps tabs with history.replaceState). */
export function currentPath(): string {
  return typeof window === "undefined" ? "" : window.location.pathname;
}

/** Runs `go` only while the person is still on `from` (a path from
 * currentPath(), taken when the work started). Returns whether it ran. */
export function navigateIfStillOn(from: string, go: () => void): boolean {
  if (currentPath() !== from) return false;
  go();
  return true;
}
