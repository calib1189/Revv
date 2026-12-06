import { describe, expect, it } from "vitest";
import { videoFillsScreen } from "@/features/feed/video-fit";

// A modern iPhone's feed area is roughly 440 x 830.
const PHONE = 440 / 830;

describe("videoFillsScreen", () => {
  it("fills the screen with a tall phone video", () => {
    expect(videoFillsScreen(9 / 16, PHONE)).toBe(true);
    expect(videoFillsScreen(1080 / 2346, PHONE)).toBe(true);
  });

  it("shows sideways, square and 3:4 videos whole", () => {
    expect(videoFillsScreen(16 / 9, PHONE)).toBe(false);
    expect(videoFillsScreen(1, PHONE)).toBe(false);
    expect(videoFillsScreen(3 / 4, PHONE)).toBe(false);
  });

  it("shows the video whole when a size is missing", () => {
    expect(videoFillsScreen(0, PHONE)).toBe(false);
    expect(videoFillsScreen(9 / 16, 0)).toBe(false);
    expect(videoFillsScreen(Number.NaN, PHONE)).toBe(false);
  });
});
