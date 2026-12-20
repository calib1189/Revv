import { afterEach, describe, expect, it } from "vitest";
import { lockPageScroll } from "@/components/ui/scroll-lock";

afterEach(() => {
  document.body.style.overflow = "";
});

describe("lockPageScroll", () => {
  it("locks and unlocks", () => {
    const unlock = lockPageScroll();
    expect(document.body.style.overflow).toBe("hidden");
    unlock();
    expect(document.body.style.overflow).toBe("");
  });

  it("stays locked until the last overlay closes, in any order", () => {
    const a = lockPageScroll();
    const b = lockPageScroll();
    a(); // the first one closes while the second is still up
    expect(document.body.style.overflow).toBe("hidden");
    b();
    expect(document.body.style.overflow).toBe("");
  });

  it("ignores a second unlock from the same overlay", () => {
    const a = lockPageScroll();
    const b = lockPageScroll();
    a();
    a();
    expect(document.body.style.overflow).toBe("hidden");
    b();
    expect(document.body.style.overflow).toBe("");
  });

  it("never restores a stale lock", () => {
    document.body.style.overflow = "hidden";
    const a = lockPageScroll();
    a();
    expect(document.body.style.overflow).toBe("");
  });
});
