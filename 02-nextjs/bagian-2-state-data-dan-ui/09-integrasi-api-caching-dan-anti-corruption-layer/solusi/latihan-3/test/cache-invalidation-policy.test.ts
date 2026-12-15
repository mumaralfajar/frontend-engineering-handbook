// File: test/cache-invalidation-policy.test.ts
import { describe, expect, it } from 'vitest';
import { planTagInvalidation } from '../src/cache-invalidation-policy';

describe('Latihan 3 — Kebijakan Cache Tag Next.js 16', () => {
  it('memakai updateTag untuk Server Action dan revalidateTag 2-argumen untuk webhook', () => {
    expect(planTagInvalidation('nusamarket-catalog', 'server-action')).toEqual({
      method: 'updateTag',
      args: ['nusamarket-catalog'],
    });
    expect(planTagInvalidation('nusamarket-catalog', 'webhook')).toEqual({
      method: 'revalidateTag',
      args: ['nusamarket-catalog', 'max'],
    });
  });
});
