// File: test/legacy-memo-audit.test.ts
import { describe, expect, it } from 'vitest';
import { countManualMemoHooks } from '../src/legacy-memo-audit.ts';

describe('Latihan 4 — Audit Boilerplate useMemo/useCallback Legacy', () => {
  it('menghitung jumlah pemakaian useMemo dan useCallback untuk prioritas pembersihan', () => {
    const code = 'const a = useMemo(() => 1, []); const b = useCallback(() => {}, []);';
    expect(countManualMemoHooks(code)).toBe(2);
  });
});
