/** PostgREST returns at most 1000 rows per request and cuts the rest off
 * silently. A count built from a plain select over many posts (a feed
 * page, a profile grid) comes up short, and posts past the cut read 0.
 * This pages through every matching row. Give `page` a stable order
 * (a unique column) so no row is skipped or repeated between pages. */
export const ROW_CAP = 1000;

export async function fetchAllRows<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += ROW_CAP) {
    const { data, error } = await page(from, from + ROW_CAP - 1);
    if (error) throw error;
    all.push(...(data ?? []));
    if (!data || data.length < ROW_CAP) return all;
  }
}
