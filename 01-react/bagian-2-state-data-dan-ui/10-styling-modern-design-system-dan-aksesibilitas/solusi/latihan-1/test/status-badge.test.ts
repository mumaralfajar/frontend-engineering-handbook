// File: test/status-badge.test.ts
import { describe, expect, it } from 'vitest';
import { getStatusBadgeClass } from '../src/status-badge.ts';

describe('Latihan 1 · getStatusBadgeClass', () => {
  it('menyelesaikan konflik padding dan warna latar dengan twMerge', () => {
    const cls = getStatusBadgeClass({ tone: 'checkedIn' }, 'px-4 bg-emerald-200');
    expect(cls).toContain('px-4');
    expect(cls).not.toContain('px-2.5');
    expect(cls).toContain('bg-emerald-200');
    expect(cls).not.toContain('bg-green-100');
  });
});
