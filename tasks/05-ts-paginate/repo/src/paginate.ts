export type Page<T> = { items: T[]; page: number; totalPages: number };

/** Returns page `page` (1-based) of `items`, `pageSize` items per page. Pages past the end are empty. */
export function paginate<T>(items: T[], page: number, pageSize: number): Page<T> {
  const start = page * pageSize;
  return { items: items.slice(start, start + pageSize), page, totalPages: Math.floor(items.length / pageSize) };
}
