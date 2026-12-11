// File: src/generics-collection.ts
export interface PageMeta {
  readonly page: number;
  readonly perPage: number;
  readonly total: number;
}

export interface PaginatedResponse<TItem, TMeta = PageMeta> {
  readonly items: readonly TItem[];
  readonly meta: TMeta;
}

export type Result<TData, TError = Error> =
  | { readonly ok: true; readonly data: TData }
  | { readonly ok: false; readonly error: TError };

export function okResult<TData>(data: TData): Result<TData, never> {
  return { ok: true, data };
}

export function errResult<TError>(error: TError): Result<never, TError> {
  return { ok: false, error };
}

export function getProperty<T extends object, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}

export function pluck<T extends object, K extends keyof T>(
  items: readonly T[],
  key: K,
): Array<T[K]> {
  return items.map((item) => item[key]);
}

export function indexBy<T extends object, K extends keyof T>(
  items: readonly T[],
  key: K,
): Map<T[K], T> {
  const index = new Map<T[K], T>();
  for (const item of items) {
    index.set(item[key], item);
  }
  return index;
}

export function createPaginatedResponse<TItem>(
  items: readonly TItem[],
  page: number,
  perPage: number,
  total: number,
): PaginatedResponse<TItem> {
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(perPage) || perPage < 1) {
    throw new RangeError('page dan perPage wajib bilangan bulat minimal 1.');
  }
  if (!Number.isInteger(total) || total < 0) {
    throw new RangeError('total wajib bilangan bulat >= 0.');
  }
  return {
    items,
    meta: { page, perPage, total },
  };
}
