import { describe, expect, it } from "vitest";
import { tallyEvents } from "./queries";

describe("tallyEvents", () => {
  it("keeps occurrences and distinct people apart", () => {
    expect(
      tallyEvents([
        { name: "perf_sample", user_id: "a" },
        { name: "perf_sample", user_id: "a" },
        { name: "perf_sample", user_id: "b" },
        { name: "download_page_view", user_id: null },
        { name: "download_page_view", user_id: null },
      ]),
    ).toEqual([
      { name: "perf_sample", count: 3, users: 2 },
      { name: "download_page_view", count: 2, users: 0 },
    ]);
  });

  it("is empty with no rows", () => {
    expect(tallyEvents([])).toEqual([]);
  });
});
