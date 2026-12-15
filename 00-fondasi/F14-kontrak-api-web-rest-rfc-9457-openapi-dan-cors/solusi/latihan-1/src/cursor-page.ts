// File: src/cursor-page.ts
export interface CursorPage<TItem> {
  readonly items: readonly TItem[];
  readonly nextCursor: string | null;
}

export function encodeCursor(id: string): string {
  if (id.trim().length === 0) {
    throw new RangeError('ID cursor tidak boleh kosong.');
  }
  return Buffer.from(id, 'utf8').toString('base64url');
}

export function decodeCursor(token: string): string {
  const decoded = Buffer.from(token, 'base64url').toString('utf8').trim();
  if (decoded.length === 0) {
    throw new RangeError('Token cursor tidak valid.');
  }
  return decoded;
}

export function paginateByCursor<TItem extends { readonly id: string }>(
  orderedItems: readonly TItem[],
  { cursor = null, limit = 10 }: { readonly cursor?: string | null; readonly limit?: number } = {},
): CursorPage<TItem> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new RangeError('limit wajib bilangan bulat 1..100.');
  }

  let startIndex = 0;
  if (cursor !== null) {
    const anchorId = decodeCursor(cursor);
    const foundIdx = orderedItems.findIndex((item) => item.id === anchorId);
    if (foundIdx === -1) {
      throw new RangeError(`Anchor cursor "${anchorId}" tidak ditemukan.`);
    }
    startIndex = foundIdx + 1;
  }

  const items = orderedItems.slice(startIndex, startIndex + limit);
  const hasMore = startIndex + limit < orderedItems.length;
  const tail = items[items.length - 1];

  return {
    items,
    nextCursor: hasMore && tail !== undefined ? encodeCursor(tail.id) : null,
  };
}
