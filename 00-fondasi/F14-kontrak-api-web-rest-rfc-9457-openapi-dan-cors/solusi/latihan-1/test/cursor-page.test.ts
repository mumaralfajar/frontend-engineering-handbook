// File: test/cursor-page.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { paginateByCursor } from '../src/cursor-page.ts';

test('paginateByCursor tidak menduplikasi item walau baris baru masuk di awal daftar', () => {
  const initial = [{ id: 'TX-4' }, { id: 'TX-3' }, { id: 'TX-2' }, { id: 'TX-1' }];
  const page1 = paginateByCursor(initial, { limit: 2 });
  assert.deepEqual(page1.items.map((i) => i.id), ['TX-4', 'TX-3']);
  assert.ok(page1.nextCursor !== null);

  // Simulasikan transaksi baru TX-5 masuk di urutan paling atas sebelum user minta halaman 2
  const updatedList = [{ id: 'TX-5' }, ...initial];
  const page2 = paginateByCursor(updatedList, { cursor: page1.nextCursor, limit: 2 });
  assert.deepEqual(page2.items.map((i) => i.id), ['TX-2', 'TX-1']);
  assert.equal(page2.nextCursor, null);
});
