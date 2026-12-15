// File: test/query-adapter.test.ts
import { describe, expect, it } from 'vitest';
import { adaptAxiosToFetchJson } from '../src/query-adapter.ts';

describe('Latihan 3 — Adapter Inkremental Axios/Redux ke TanStack Query', () => {
  it('membuka payload .data dan melempar error pada status non-2xx', async () => {
    await expect(
      adaptAxiosToFetchJson(async () => ({ data: { total: 5 }, status: 200 })),
    ).resolves.toEqual({ total: 5 });

    await expect(
      adaptAxiosToFetchJson(async () => ({ data: null, status: 500 })),
    ).rejects.toThrow(/500/);
  });
});
