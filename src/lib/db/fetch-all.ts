/** PostgREST returns at most 1000 rows per request and cuts the rest off
 * silently. A count built from a plain select over many posts (a feed
 * page, a profile grid) comes up short, and posts past the cut read 0.
 * This pages through every matching row. Give `page` a stable order
 * (a unique column) so no row is skipped or repeated between pages. */
export const ROW_CAP = 1000;

/** Pages fetched at once after a full first page. Most results fit in a
 * few pages, so this usually turns N round trips into two. */
export const PARALLEL_PAGES = 4;

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const fetchPage = async (index: number): Promise<T[]> => {
    const { data, error } = await page(index * ROW_CAP, index * ROW_CAP + ROW_CAP - 1);
    if (error) throw error;
    return data ?? [];
  };
  const first = await fetchPage(0);
  if (first.length < ROW_CAP) return first;
  const all = [...first];
  for (let next = 1; ; next += PARALLEL_PAGES) {
    const batch = await Promise.all(Array.from({ length: PARALLEL_PAGES }, (_, i) => fetchPage(next + i)));
    for (const rows of batch) {
      all.push(...rows);
      if (rows.length < ROW_CAP) return all;
    }
  }
}
