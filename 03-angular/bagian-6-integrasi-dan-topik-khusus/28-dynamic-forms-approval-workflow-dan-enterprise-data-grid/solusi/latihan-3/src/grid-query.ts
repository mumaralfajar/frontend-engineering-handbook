// File: src/grid-query.ts
export interface GridItem {
  readonly id: string;
  readonly amount: number;
}

export function queryGridPage(
  items: readonly GridItem[],
  sortDir: 'asc' | 'desc',
  page: number,
  pageSize: number
): GridItem[] {
  const sorted = [...items].sort((a, b) =>
    sortDir === 'asc' ? a.amount - b.amount : b.amount - a.amount
  );
  const start = Math.max(0, (page - 1) * pageSize);
  return sorted.slice(start, start + pageSize);
}
