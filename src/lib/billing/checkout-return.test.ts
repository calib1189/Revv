import { describe, expect, it } from "vitest";
import { checkoutReturnPath, checkoutReturnUrl } from "@/lib/billing/checkout-return";

const CAR = "e5fdf7c8-a2c7-40c7-83bc-a9d7d5739c32";

describe("checkout return", () => {
  it("sends every checkout back through /checkout/done", () => {
    expect(checkoutReturnUrl({ kind: "tee" }, "ordered")).toMatch(/\/checkout\/done\?item=tee&s=ordered$/);
    expect(checkoutReturnUrl({ kind: "decal", vehicleId: CAR }, "canceled")).toContain(`item=decal&s=canceled&car=${CAR}`);
  });

  it("maps back to the page the order started on", () => {
    expect(checkoutReturnPath("tee", "ordered", null)).toBe("/store?tee=ordered");
    expect(checkoutReturnPath("tee", "canceled", null)).toBe("/store?tee=bag");
    expect(checkoutReturnPath("poster", "ordered", CAR)).toBe(`/garage/${CAR}?poster=ordered`);
    expect(checkoutReturnPath("decal", "canceled", CAR)).toBe(`/garage/${CAR}`);
  });

  it("refuses anything it didn't build", () => {
    expect(checkoutReturnPath("poster", "ordered", "../admin")).toBeNull();
    expect(checkoutReturnPath("tee", "paid", null)).toBeNull();
    expect(checkoutReturnPath("hat", "ordered", null)).toBeNull();
  });
});
