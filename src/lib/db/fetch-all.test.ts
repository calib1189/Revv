import { describe, expect, it } from "vitest";
import { fetchAllRows, PARALLEL_PAGES, ROW_CAP } from "@/lib/db/fetch-all";

/** A fake table that, like PostgREST, never returns more than ROW_CAP rows. */
function table(size: number) {
  const rows = Array.from({ length: size }, (_, i) => ({ i }));
  const calls: Array<[number, number]> = [];
  const page = async (from: number, to: number) => {
    calls.push([from, to]);
    return { data: rows.slice(from, Math.min(to + 1, from + ROW_CAP)), error: null };
  };
  return { page, calls };
}

describe("fetchAllRows", () => {
  it("returns every row past the 1000-row cap", async () => {
    const { page } = table(2345);
    expect(await fetchAllRows(page)).toHaveLength(2345);
  });

  it("asks again when the count lands exactly on the cap", async () => {
    const { page, calls } = table(ROW_CAP);
    expect(await fetchAllRows(page)).toHaveLength(ROW_CAP);
    expect(calls.length).toBeGreaterThan(1);
  });

  it("fetches later pages together, in order, without repeats", async () => {
    const { page, calls } = table(ROW_CAP * 6 + 7);
    const rows = await fetchAllRows(page);
    expect(rows.map((r) => r.i)).toEqual(Array.from({ length: ROW_CAP * 6 + 7 }, (_, i) => i));
    // First page, then batches of PARALLEL_PAGES: 1 + 4 + 4 requests.
    expect(calls).toHaveLength(1 + 2 * PARALLEL_PAGES);
  });

  it("makes one request for a small result", async () => {
    const { page, calls } = table(12);
    expect(await fetchAllRows(page)).toHaveLength(12);
    expect(calls).toHaveLength(1);
  });

  it("throws the database error", async () => {
    const boom = new Error("boom");
    await expect(fetchAllRows(async () => ({ data: null, error: boom }))).rejects.toBe(boom);
  });
});
