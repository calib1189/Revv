import { describe, expect, it } from "vitest";
import { carrierName, printfulTracking, printifyTracking, safeTrackingUrl } from "./tracking";

describe("printifyTracking", () => {
  const item = { status: "in-production", estimated_delivery_at: "2027-01-05T04:36:28.000Z" };

  it("is printing, with the estimate, before anything ships", () => {
    const t = printifyTracking({ status: "in-production", line_items: [item, item] });
    expect(t.stage).toBe("printing");
    expect(t.number).toBeNull();
    expect(t.estimatedDeliveryAt).toBe("2027-01-05T04:36:28.000Z");
  });

  it("is shipped once a shipment has a tracking number", () => {
    const t = printifyTracking({
      status: "fulfilled",
      line_items: [{ ...item, shipped_at: "2026-12-29 10:00:00+00:00" }],
      shipments: [{ carrier: "usps", number: "9400111", url: "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111", delivered_at: null }],
    });
    expect(t).toMatchObject({ stage: "shipped", carrier: "USPS", number: "9400111", shippedAt: "2026-12-29T10:00:00.000Z" });
  });

  it("is delivered only when every shipment is", () => {
    const shipments = [
      { carrier: "usps", number: "1", url: null, delivered_at: "2027-01-03 15:00:00+00:00" },
      { carrier: "usps", number: "2", url: null, delivered_at: null },
    ];
    expect(printifyTracking({ status: "fulfilled", shipments }).stage).toBe("shipped");
    const all = printifyTracking({ status: "fulfilled", shipments: [shipments[0]] });
    expect(all.stage).toBe("delivered");
    expect(all.deliveredAt).toBe("2027-01-03T15:00:00.000Z");
    expect(all.estimatedDeliveryAt).toBeNull();
  });

  it("reads a canceled order as canceled", () => {
    expect(printifyTracking({ status: "canceled", line_items: [item] }).stage).toBe("canceled");
  });

  it("survives a response missing everything", () => {
    expect(printifyTracking({}).stage).toBe("printing");
  });
});

describe("printfulTracking", () => {
  it("reads Printful's shipments and unix dates", () => {
    const t = printfulTracking({
      status: "fulfilled",
      shipments: [{ carrier: "UPS", tracking_number: "1Z999", tracking_url: "https://www.ups.com/track?tracknum=1Z999", shipped_at: 1767000000, delivered_at: null }],
    });
    expect(t).toMatchObject({ stage: "shipped", carrier: "UPS", number: "1Z999", shippedAt: new Date(1767000000 * 1000).toISOString() });
  });

  it("is printing while pending or in process", () => {
    expect(printfulTracking({ status: "inprocess", shipments: [] }).stage).toBe("printing");
  });
});

describe("helpers", () => {
  it("names carriers people know", () => {
    expect(carrierName("fedex")).toBe("FedEx");
    expect(carrierName("asendia")).toBe("ASENDIA");
    expect(carrierName(null)).toBeNull();
  });

  it("only keeps https tracking links", () => {
    expect(safeTrackingUrl("https://www.ups.com/track")).toBe("https://www.ups.com/track");
    expect(safeTrackingUrl("javascript:alert(1)")).toBeNull();
    expect(safeTrackingUrl("http://example.com")).toBeNull();
    expect(safeTrackingUrl("not a url")).toBeNull();
  });
});
