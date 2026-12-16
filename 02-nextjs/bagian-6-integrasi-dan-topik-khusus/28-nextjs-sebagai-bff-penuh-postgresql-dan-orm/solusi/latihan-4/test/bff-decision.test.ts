// File: test/bff-decision.test.ts
import { describe, expect, it } from 'vitest';
import { decideBffVsSeparateBackend } from '../src/bff-decision';

describe('Latihan 4 — Matriks Keputusan BFF vs Backend Terpisah', () => {
  it('memilih separate-backend bila ada mobile consumer atau worker 24/7', () => {
    expect(
      decideBffVsSeparateBackend({
        hasNativeMobileApp: true,
        needsLongRunningWorkers: false,
        teamCount: 1,
      })
    ).toBe('separate-backend');

    expect(
      decideBffVsSeparateBackend({
        hasNativeMobileApp: false,
        needsLongRunningWorkers: false,
        teamCount: 2,
      })
    ).toBe('nextjs-bff');
  });
});
