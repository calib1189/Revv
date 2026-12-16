/** The fresh list with the post currently first kept first, so a refresh
 * that lands while someone's still on the opening post doesn't change it. */
export function keepFirstPost<T extends { post: { id: string } }>(current: readonly T[], fresh: T[]): T[] {
  const first = current[0];
  if (!first || fresh.length === 0) return fresh;
  const same = fresh.find((p) => p.post.id === first.post.id) ?? first;
  return [same, ...fresh.filter((p) => p.post.id !== first.post.id)];
}
