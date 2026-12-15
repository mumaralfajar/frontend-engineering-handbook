// File: test/badge-tokens.test.ts
import { describe, expect, it } from 'vitest';
import { resolveStatusBadgeClass } from '../src/badge-tokens';

describe('Latihan 1 — cva + twMerge', () => {
  it('menyelesaikan konflik kelas padding tanpa menumpuk utilitas ganda', () => {
    const cls = resolveStatusBadgeClass({ status: 'paid' }, 'px-4');
    expect(cls).toContain('bg-emerald-100');
    expect(cls).toContain('px-4');
    expect(cls).not.toContain('px-2.5');
  });
});
