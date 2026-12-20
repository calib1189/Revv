import { afterEach, describe, expect, it, vi } from "vitest";
import { currentPath, navigateIfStillOn } from "./still-on";

describe("navigateIfStillOn", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("navigates when the person is still on the page that started it", () => {
    window.history.replaceState(null, "", "/stories/new");
    const from = currentPath();
    const go = vi.fn();
    expect(navigateIfStillOn(from, go)).toBe(true);
    expect(go).toHaveBeenCalledOnce();
  });

  it("does nothing once they've moved to another page", () => {
    window.history.replaceState(null, "", "/stories/new");
    const from = currentPath();
    window.history.replaceState(null, "", "/feed");
    const go = vi.fn();
    expect(navigateIfStillOn(from, go)).toBe(false);
    expect(go).not.toHaveBeenCalled();
  });

  it("ignores the query string", () => {
    window.history.replaceState(null, "", "/discover/shop/abc?category=tuning");
    const from = currentPath();
    window.history.replaceState(null, "", "/discover/shop/abc?category=detail");
    const go = vi.fn();
    expect(navigateIfStillOn(from, go)).toBe(true);
  });
});
