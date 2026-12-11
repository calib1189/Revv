import { describe, expect, it } from "vitest";
import { cropRectForAspect, aspectNeedsPan, panOffsetAfterDrag } from "./crop";

describe("cropRectForAspect", () => {
  it("never crops for 'original'", () => {
    expect(cropRectForAspect("original", 0.5, 1920, 1080)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
  });

  it("crops width (keeps full height) for a landscape clip to 9:16", () => {
    const rect = cropRectForAspect("9:16", 0.5, 1920, 1080);
    expect(rect.height).toBe(1);
    expect(rect.width).toBeCloseTo((9 / 16) / (1920 / 1080), 5);
    // Centered pan (0.5) should center the crop window horizontally.
    expect(rect.x).toBeCloseTo((1 - rect.width) / 2, 5);
  });

  it("pan offset 0 and 1 sit at the crop window's two extremes", () => {
    const left = cropRectForAspect("9:16", 0, 1920, 1080);
    const right = cropRectForAspect("9:16", 1, 1920, 1080);
    expect(left.x).toBeCloseTo(0, 5);
    expect(right.x).toBeCloseTo(1 - right.width, 5);
  });

  it("crops height (keeps full width) for a portrait clip to 1:1", () => {
    const rect = cropRectForAspect("1:1", 0.5, 1080, 1920);
    expect(rect.width).toBe(1);
    expect(rect.height).toBeCloseTo(1080 / 1920, 5);
  });

  it("returns a full-frame rect when video dimensions are unknown", () => {
    expect(cropRectForAspect("9:16", 0.5, 0, 0)).toEqual({
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
  });

  it("crops nothing when the source already matches the target aspect", () => {
    const rect = cropRectForAspect("9:16", 0.5, 1080, 1920);
    expect(rect).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});

describe("cropRectForAspect with rotation", () => {
  it("targets the inverse aspect at 90° so the rotated result matches the requested ratio", () => {
    // A 1920x1080 landscape source, rotated 90°, cropped to 9:16: the
    // pre-rotation crop should actually be a 16:9 window (the inverse of
    // 9/16) so that after rotating 90° it reads as 9:16.
    const rotated = cropRectForAspect("9:16", 0.5, 1920, 1080, 90);
    const equivalent = cropRectForAspect("9:16", 0.5, 1080, 1920, 0);
    // Cropping a 1920x1080 frame to 16:9 crops nothing (it already is
    // 16:9) — same shape as cropping a 1080x1920 frame to 9:16.
    expect(rotated).toEqual(equivalent);
  });

  it("270° behaves the same as 90° for the crop rect (both swap the axis)", () => {
    const at90 = cropRectForAspect("1:1", 0.5, 1920, 1080, 90);
    const at270 = cropRectForAspect("1:1", 0.5, 1920, 1080, 270);
    expect(at90).toEqual(at270);
  });

  it("180° behaves the same as 0° (no axis swap)", () => {
    const at0 = cropRectForAspect("9:16", 0.5, 1920, 1080, 0);
    const at180 = cropRectForAspect("9:16", 0.5, 1920, 1080, 180);
    expect(at0).toEqual(at180);
  });
});

describe("aspectNeedsPan", () => {
  it("is false for 'original'", () => {
    expect(aspectNeedsPan("original", 1920, 1080)).toBe(false);
  });

  it("is false when the clip already matches the target aspect", () => {
    expect(aspectNeedsPan("9:16", 1080, 1920)).toBe(false);
  });

  it("is true when the target aspect actually crops the clip", () => {
    expect(aspectNeedsPan("9:16", 1920, 1080)).toBe(true);
    expect(aspectNeedsPan("1:1", 1920, 1080)).toBe(true);
  });
});

describe("panOffsetAfterDrag", () => {
  // A portrait photo cropped square: the window slides up and down.
  const portrait = { aspect: "1:1" as const, sourceWidth: 1000, sourceHeight: 2000, viewWidth: 300, viewHeight: 300 };

  it("doesn't move until the finger does", () => {
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.5, dx: 0, dy: 0 })).toBe(0.5);
  });

  it("moves the picture with the finger: dragging up shows more of the bottom", () => {
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.5, dx: 0, dy: -100 })).toBeGreaterThan(0.5);
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.5, dx: 0, dy: 100 })).toBeLessThan(0.5);
  });

  it("moves by exactly the dragged distance", () => {
    // Hidden part is 300px on screen (the photo is 600px tall at this size).
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.5, dx: 0, dy: -150 })).toBeCloseTo(1, 5);
  });

  it("ignores the other direction and stops at the edges", () => {
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.5, dx: 200, dy: 0 })).toBe(0.5);
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.9, dx: 0, dy: -1000 })).toBe(1);
    expect(panOffsetAfterDrag({ ...portrait, startOffset: 0.1, dx: 0, dy: 1000 })).toBe(0);
  });

  it("pans sideways for a landscape clip cropped to 9:16", () => {
    const landscape = { aspect: "9:16" as const, sourceWidth: 1920, sourceHeight: 1080, viewWidth: 270, viewHeight: 480 };
    expect(panOffsetAfterDrag({ ...landscape, startOffset: 0.5, dx: -50, dy: 0 })).toBeGreaterThan(0.5);
    expect(panOffsetAfterDrag({ ...landscape, startOffset: 0.5, dx: 0, dy: -50 })).toBe(0.5);
  });

  it("follows the finger when the picture is rotated a quarter turn", () => {
    // Rotated 90 clockwise, the source's top is on the right of the screen,
    // so dragging right brings more of the source's bottom (on the left) into view.
    const rotated = { ...portrait, rotation: 90 as const };
    expect(panOffsetAfterDrag({ ...rotated, startOffset: 0.5, dx: 100, dy: 0 })).toBeGreaterThan(0.5);
    expect(panOffsetAfterDrag({ ...rotated, startOffset: 0.5, dx: 0, dy: 100 })).toBe(0.5);
  });

  it("never moves an uncropped picture", () => {
    expect(panOffsetAfterDrag({ ...portrait, aspect: "original", startOffset: 0.5, dx: 0, dy: -100 })).toBe(0.5);
  });
});
