// File: test/subscription-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditMemorySafeSubscription } from '../src/subscription-audit';

describe('Latihan 4 — Audit Subscription Aman Memori', () => {
  it('menolak subscribe tanpa takeUntilDestroyed atau unsubscribe', () => {
    expect(auditMemorySafeSubscription('stream$.subscribe(() => {});')).toBe(false);
    expect(
      auditMemorySafeSubscription(
        'stream$.pipe(takeUntilDestroyed()).subscribe(() => {});'
      )
    ).toBe(true);
  });
});
