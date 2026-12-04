import { describe, expect, it } from "vitest";
import { ratingInputFingerprint, shouldHoldScore } from "./score-hold";

const base = { photoUrls: ["https://x/a.jpg", "https://x/b.jpg"], summary: "2004 Subaru WRX STI; mods: coilovers", kind: "car" };

describe("ratingInputFingerprint", () => {
  it("ignores photo order", () => {
    expect(ratingInputFingerprint(base)).toBe(
      ratingInputFingerprint({ ...base, photoUrls: ["https://x/b.jpg", "https://x/a.jpg"] }),
    );
  });

  it("changes with a new photo", () => {
    expect(ratingInputFingerprint(base)).not.toBe(
      ratingInputFingerprint({ ...base, photoUrls: [...base.photoUrls, "https://x/c.jpg"] }),
    );
  });

  it("changes with a new mod", () => {
    expect(ratingInputFingerprint(base)).not.toBe(
      ratingInputFingerprint({ ...base, summary: base.summary + ", wheels" }),
    );
  });
});

describe("shouldHoldScore", () => {
  const fp = ratingInputFingerprint(base);

  it("holds a lower score on the same build", () => {
    expect(shouldHoldScore({ savedScore: 82, savedFingerprint: fp, newScore: 79.5, fingerprint: fp })).toBe(true);
  });

  it("takes a higher score on the same build", () => {
    expect(shouldHoldScore({ savedScore: 82, savedFingerprint: fp, newScore: 84, fingerprint: fp })).toBe(false);
  });

  it("takes a lower score when the build changed", () => {
    const changed = ratingInputFingerprint({ ...base, summary: "different" });
    expect(shouldHoldScore({ savedScore: 82, savedFingerprint: fp, newScore: 70, fingerprint: changed })).toBe(false);
  });

  it("takes the new score when the saved one has no fingerprint", () => {
    expect(shouldHoldScore({ savedScore: 82, savedFingerprint: null, newScore: 70, fingerprint: fp })).toBe(false);
  });

  it("takes the first score", () => {
    expect(shouldHoldScore({ savedScore: null, savedFingerprint: null, newScore: 50, fingerprint: fp })).toBe(false);
  });
});
