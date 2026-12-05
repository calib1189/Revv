import { describe, expect, it } from "vitest";
import { faqJsonLd, meetupJsonLd, metaText, postDescription, profileDescription, sentence } from "@/lib/seo/site";

describe("metaText", () => {
  it("keeps short text", () => {
    expect(metaText("  Clean   E30  ")).toBe("Clean E30");
  });

  it("cuts long text at a word with an ellipsis", () => {
    const out = metaText("word ".repeat(60), 40);
    expect(out.length).toBeLessThanOrEqual(40);
    expect(out.endsWith("word…")).toBe(true);
  });
});

describe("profileDescription", () => {
  it("names one car and the best score", () => {
    expect(
      profileDescription({ username: "xlv", displayName: "Xander", carNames: ["2025 Honda Civic"], bestScore: 89.85 }),
    ).toBe("Xander (@xlv) on SORZA. Garage: 2025 Honda Civic. Best build score: 89.85.");
  });

  it("leaves out what it doesn't know", () => {
    expect(profileDescription({ username: "a", displayName: null, carNames: [], bestScore: null })).toBe("@a on SORZA.");
  });

  it("counts several cars", () => {
    expect(profileDescription({ username: "a", displayName: null, carNames: ["E30", "S2000", "Miata"], bestScore: null })).toBe(
      "@a on SORZA. Garage: E30, S2000 and 1 more.",
    );
  });
});

describe("postDescription", () => {
  it("leads with the caption", () => {
    expect(postDescription({ caption: "New wheels", username: "a", carName: "GTI" })).toBe("New wheels (@a, GTI on SORZA)");
  });

  it("falls back without a caption", () => {
    expect(postDescription({ caption: " ", username: "a", carName: null })).toBe(
      "@a posted on SORZA, the app that rates car builds with AI.",
    );
  });
});

describe("structured data", () => {
  it("marks up every question", () => {
    const ld = faqJsonLd([{ q: "Q?", a: "A." }]);
    expect(ld["@type"]).toBe("FAQPage");
    expect((ld.mainEntity as unknown[]).length).toBe(1);
  });

  it("adds coordinates only when known", () => {
    const base = { id: "m", title: "Cars & Coffee", description: null, locationName: "Dallas, TX", startsAt: "2026-12-12T15:00:00Z" };
    expect(JSON.stringify(meetupJsonLd({ ...base, lat: null, lng: null }))).not.toContain("GeoCoordinates");
    expect(JSON.stringify(meetupJsonLd({ ...base, lat: 32.7, lng: -96.8 }))).toContain("GeoCoordinates");
  });
});

describe("sentence", () => {
  it("adds a full stop only when missing", () => {
    expect(sentence("Bring only Toyotas")).toBe("Bring only Toyotas.");
    expect(sentence("All welcome!")).toBe("All welcome!");
  });
});
