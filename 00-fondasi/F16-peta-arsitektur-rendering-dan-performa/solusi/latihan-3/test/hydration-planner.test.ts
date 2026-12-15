// File: test/hydration-planner.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { planIncrementalHydration } from '../src/hydration-planner.ts';

test('planIncrementalHydration membatasi hydration awal agar main thread tidak tersumbat', () => {
  const plan = planIncrementalHydration([
    { id: 'artikel-deskripsi', aboveTheFold: true, requiresClientEvents: false, jsGzipKb: 0 },
    { id: 'tombol-beli', aboveTheFold: true, requiresClientEvents: true, jsGzipKb: 14 },
    { id: 'grafik-analitik', aboveTheFold: true, requiresClientEvents: true, jsGzipKb: 90 },
    { id: 'komentar-pembeli', aboveTheFold: false, requiresClientEvents: true, jsGzipKb: 45 },
  ]);

  assert.equal(plan.items[0]?.mode, 'server-only');
  assert.equal(plan.items[1]?.mode, 'immediate');
  assert.equal(plan.items[2]?.mode, 'on-interaction');
  assert.equal(plan.items[3]?.mode, 'on-viewport');
  assert.equal(plan.immediateLoadKb, 14);
  assert.equal(plan.deferredLoadKb, 135);
});
