// File: test/ci-gates.test.ts
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { evaluateProductionGate } from '../src/lib/ci-gates';
import { proxy } from '../src/proxy';

describe('Modul 16 Next.js — E2E Production & CI Gates', () => {
  it('menyuntikkan header x-nusamarket-proxy pada proxy.ts', () => {
    const res = proxy(new NextRequest('https://nusamarket.test/'));
    expect(res.headers.get('x-nusamarket-proxy')).toBe('active');
  });

  it('menolak rilis saat terdapat console error atau ukuran Client JS melampaui budget', () => {
    expect(
      evaluateProductionGate({
        status: 200,
        consoleErrors: [],
        clientJsKb: 180,
        maxBudgetKb: 250,
      }).passed,
    ).toBe(true);

    const failed = evaluateProductionGate({
      status: 200,
      consoleErrors: ['Hydration failed'],
      clientJsKb: 310,
      maxBudgetKb: 250,
    });
    expect(failed.passed).toBe(false);
    expect(failed.reasons.length).toBe(2);
  });
});
