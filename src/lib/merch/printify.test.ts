import { describe, expect, it } from "vitest";
import { printifyOrderBody, splitName } from "@/lib/merch/printify";

describe("printify order", () => {
  it("names the 1717, the variant and both print files, shipped standard to the Stripe address", () => {
    const body = printifyOrderBody({
      orderId: "o-1",
      label: "SORZA tee: Ranked (L)",
      items: [
        {
          blueprintId: 706,
          printProviderId: 29,
          variantId: 73204,
          files: [
            { type: "front", url: "https://sorza.net/merch/print/big-s-front-white.png" },
            { type: "back", url: "https://sorza.net/merch/print/big-s-back-white.png" },
          ],
        },
      ],
      recipient: { name: "Sam Lee Park", address1: "1 Main St", address2: null, city: "Austin", stateCode: "TX", zip: "78701", countryCode: "US", email: "sam@example.com" },
    });
    expect(body.line_items).toEqual([
      {
        blueprint_id: 706,
        print_provider_id: 29,
        variant_id: 73204,
        quantity: 1,
        print_areas: {
          front: "https://sorza.net/merch/print/big-s-front-white.png",
          back: "https://sorza.net/merch/print/big-s-back-white.png",
        },
      },
    ]);
    expect(body.shipping_method).toBe(1);
    expect(body.external_id).toBe("o-1");
    expect(body.address_to).toEqual({
      first_name: "Sam",
      last_name: "Lee Park",
      email: "sam@example.com",
      country: "US",
      region: "TX",
      address1: "1 Main St",
      city: "Austin",
      zip: "78701",
    });
  });

  it("puts every shirt of a bag in one order, one line each", () => {
    const shirt = (variantId: number) => ({ blueprintId: 706, printProviderId: 29, variantId, files: [{ type: "front", url: "f" }, { type: "back", url: "b" }] });
    const body = printifyOrderBody({
      orderId: "o-1",
      label: "SORZA tees (2)",
      items: [shirt(73204), shirt(73204)],
      recipient: { name: "Sam", address1: "1 Main St", address2: null, city: "Austin", stateCode: "TX", zip: "78701", countryCode: "US", email: null },
    });
    expect(body.line_items.map((l) => [l.variant_id, l.quantity])).toEqual([
      [73204, 1],
      [73204, 1],
    ]);
  });

  it("splits a one-word name into a first name", () => {
    expect(splitName("  Cher ")).toEqual({ first_name: "Cher", last_name: "" });
  });
});
