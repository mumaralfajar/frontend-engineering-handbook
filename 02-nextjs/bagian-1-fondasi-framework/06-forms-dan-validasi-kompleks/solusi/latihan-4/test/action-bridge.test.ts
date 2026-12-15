// File: test/action-bridge.test.ts
import { describe, expect, it } from 'vitest';
import { submitViaServerActionAdapter } from '../src/action-bridge.ts';

describe('Latihan 4 — Migrasi pages/api + fetch ke Server Action', () => {
  it('mengonversi FormData ke payload endpoint lama selama masa transisi', async () => {
    const fd = new FormData();
    fd.set('sku', 'NM-101');
    const res = await submitViaServerActionAdapter(fd, async (body) => ({
      ok: body.sku === 'NM-101',
      message: 'Tersimpan',
    }));
    expect(res).toEqual({ status: 'success', message: 'Tersimpan' });
  });
});
