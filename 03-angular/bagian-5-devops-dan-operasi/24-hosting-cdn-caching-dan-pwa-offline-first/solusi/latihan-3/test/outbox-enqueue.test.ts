// File: test/outbox-enqueue.test.ts
import { describe, expect, it } from 'vitest';
import { enqueueOfflineDraft } from '../src/outbox-enqueue.js';

describe('Latihan 3 · Offline Outbox Enqueue', () => {
  it('mendeduplikasi idempotencyKey dan memblokir NIK 16 digit', () => {
    const q1 = enqueueOfflineDraft([], { idempotencyKey: 'K1', note: 'Aman' });
    const q2 = enqueueOfflineDraft(q1, { idempotencyKey: 'K1', note: 'Dup' });
    expect(q2).toHaveLength(1);
    expect(() =>
      enqueueOfflineDraft(q2, {
        idempotencyKey: 'K2',
        note: '3171000000000001',
      })
    ).toThrow(/BR-04/);
  });
});
