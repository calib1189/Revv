import { describe, expect, it } from "vitest";
import { battleVideoChoice, pickBattleVideo } from "@/lib/battles/battle-video";

const videos = [
  { mediaId: "v-new", createdAt: "2026-12-10T00:00:00Z" },
  { mediaId: "v-old", createdAt: "2026-11-01T00:00:00Z" },
];

describe("pickBattleVideo", () => {
  it("plays the car's latest video when the owner hasn't picked one", () => {
    expect(pickBattleVideo({ battleMediaId: null, heroMediaId: "photo", videos })).toBe("v-new");
    expect(pickBattleVideo({ battleMediaId: null, heroMediaId: "photo", videos: [...videos].reverse() })).toBe("v-new");
  });

  it("plays the video the owner picked", () => {
    expect(pickBattleVideo({ battleMediaId: "v-old", heroMediaId: "photo", videos })).toBe("v-old");
  });

  it("shows just the photo when the owner picked the photo", () => {
    expect(pickBattleVideo({ battleMediaId: "photo", heroMediaId: "photo", videos })).toBeNull();
  });

  it("falls back to the latest video when the picked one is gone", () => {
    expect(pickBattleVideo({ battleMediaId: "deleted", heroMediaId: "photo", videos })).toBe("v-new");
  });

  it("has nothing to play for a car with no videos", () => {
    expect(pickBattleVideo({ battleMediaId: null, heroMediaId: "photo", videos: [] })).toBeNull();
    expect(pickBattleVideo({ battleMediaId: undefined, heroMediaId: null, videos: [] })).toBeNull();
  });
});

describe("battleVideoChoice", () => {
  it("says which option the picker should show as selected", () => {
    expect(battleVideoChoice({ battleMediaId: null, heroMediaId: "photo", videos })).toBe("auto");
    expect(battleVideoChoice({ battleMediaId: "photo", heroMediaId: "photo", videos })).toBe("photo");
    expect(battleVideoChoice({ battleMediaId: "v-old", heroMediaId: "photo", videos })).toBe("v-old");
    expect(battleVideoChoice({ battleMediaId: "deleted", heroMediaId: "photo", videos })).toBe("auto");
  });
});
