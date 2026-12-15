// File: test/pages-to-app-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { unwrapLegacyGssp } from '../src/pages-to-app-bridge.ts';

describe('Latihan 4 — Migrasi getServerSideProps Pages Router ke App Router', () => {
  it('mengambil props langsung untuk dipakai pada async Server Component', async () => {
    const data = await unwrapLegacyGssp(async () => ({
      props: { title: 'Kopi Gayo' },
    }));
    expect(data).toEqual({ title: 'Kopi Gayo' });
  });
});
