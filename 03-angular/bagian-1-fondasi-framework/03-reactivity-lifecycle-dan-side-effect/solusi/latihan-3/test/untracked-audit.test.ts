// File: test/untracked-audit.test.ts
import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { buildAuditSnapshot } from '../src/untracked-audit';

describe('Latihan 3 — Pembacaan Non-Reaktif untracked()', () => {
  it('hanya melacak amount dan tidak bereaksi saat operator berubah', () => {
    const amount = signal(1000);
    const operator = signal('OP-1');
    const snap = buildAuditSnapshot(amount, operator);

    expect(snap()).toBe('OP-1:1000');
    operator.set('OP-2');
    expect(snap()).toBe('OP-1:1000');
    amount.set(2000);
    expect(snap()).toBe('OP-2:2000');
  });
});
