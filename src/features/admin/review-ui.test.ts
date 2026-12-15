import { describe, expect, it } from "vitest";
import { safeHttpUrl } from "@/features/admin/review-ui";

describe("safeHttpUrl", () => {
  it("keeps web links", () => {
    expect(safeHttpUrl("https://instagram.com/p/abc")).toBe("https://instagram.com/p/abc");
    expect(safeHttpUrl("http://example.com")).toBe("http://example.com/");
  });

  it("refuses anything that isn't http(s)", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("data:text/html,hi")).toBeNull();
    expect(safeHttpUrl("not a link")).toBeNull();
    expect(safeHttpUrl("")).toBeNull();
    expect(safeHttpUrl(null)).toBeNull();
  });
});
