// File: test/console-gate.test.ts
import { describe, expect, it } from 'vitest';
import { findHydrationOrConsoleFailures } from '../src/console-gate';

describe('Latihan 2 — Gerbang Console & Hydration', () => {
  it('menyaring log hydration mismatch dan uncaught error', () => {
    expect(findHydrationOrConsoleFailures(['info: ready', 'Hydration failed because...'])).toEqual([
      'Hydration failed because...',
    ]);
  });
});
