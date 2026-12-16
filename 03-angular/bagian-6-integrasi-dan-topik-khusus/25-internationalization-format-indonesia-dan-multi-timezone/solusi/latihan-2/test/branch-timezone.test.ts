// File: test/branch-timezone.test.ts
import { describe, expect, it } from 'vitest';
import { formatBranchTimestamp } from '../src/branch-timezone';

describe('M25 Latihan 2 · Multi-Timezone Indonesia', () => {
  it('mengonversi UTC ke WIB, WITA, dan WIT dengan benar', () => {
    expect(formatBranchTimestamp('2026-08-17T08:15:00Z', 'WIB')).toBe('15.15 WIB');
    expect(formatBranchTimestamp('2026-08-17T08:15:00Z', 'WITA')).toBe('16.15 WITA');
    expect(formatBranchTimestamp('2026-08-17T08:15:00Z', 'WIT')).toBe('17.15 WIT');
  });
});
