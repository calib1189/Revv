import { describe, expect, it } from "vitest";
import { groupTeeOrders, printerFor } from "./shop-orders";

const row = (id: string, over: Partial<Parameters<typeof groupTeeOrders>[0][number]> = {}) => ({
  id,
  design: "big-s",
  size: "L",
  variant_id: 79048,
  status: "sent_to_printer",
  amount_cents: 2999,
  created_at: "2026-12-20T02:33:00Z",
  printer_order_id: "6b2751a1d67b39ac4a098796",
  ...over,
});

describe("groupTeeOrders", () => {
  it("shows a bag's shirts as one order", () => {
    const [order, ...rest] = groupTeeOrders([row("a"), row("b", { size: "XL" }), row("c", { design: "wordmark" })]);
    expect(rest).toHaveLength(0);
    expect(order).toMatchObject({ id: "a", count: 3, title: "3 SORZA tees", amountCents: 8997, status: "printing", printerOrderId: "6b2751a1d67b39ac4a098796" });
  });

  it("keeps orders not sent yet apart, and drops unpaid ones", () => {
    const orders = groupTeeOrders([
      row("a", { status: "paid", printer_order_id: null }),
      row("b", { status: "paid", printer_order_id: null }),
      row("c", { status: "awaiting_payment", printer_order_id: null }),
    ]);
    expect(orders.map((o) => [o.id, o.count, o.status])).toEqual([
      ["a", 1, "processing"],
      ["b", 1, "processing"],
    ]);
  });

  it("flags the whole order when any shirt failed", () => {
    const [order] = groupTeeOrders([row("a"), row("b", { status: "failed" })]);
    expect(order.status).toBe("problem");
  });
});

describe("printerFor", () => {
  it("tells Printify's ids from Printful's", () => {
    expect(printerFor("6b2751a1d67b39ac4a098796")).toBe("printify");
    expect(printerFor("187248146")).toBe("printful");
    expect(printerFor("../admin")).toBeNull();
    expect(printerFor(null)).toBeNull();
  });
});
