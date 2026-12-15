// File: src/query-adapter.ts
export interface LegacyAxiosResponse<T> {
  readonly data: T;
  readonly status: number;
}

export async function adaptAxiosToFetchJson<T>(
  legacyRequest: () => Promise<LegacyAxiosResponse<T>>,
): Promise<T> {
  const res = await legacyRequest();
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.data;
}
