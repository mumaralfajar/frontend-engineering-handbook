// File: test/zoneless-compat.test.ts
import { describe, expect, it } from 'vitest';
import { evaluateZonelessCompatibility } from '../src/zoneless-compat';

describe('M29 Latihan 3 · Evaluasi Kompatibilitas Zoneless', () => {
  it('hanya meloloskan komponen OnPush/Signals tanpa Zone.js dan mutasi liar', () => {
    expect(
      evaluateZonelessCompatibility({
        usesSignalsOrOnPush: true,
        mutatesStateOutsideZone: false,
        importsZoneJs: false,
      })
    ).toBe(true);
    expect(
      evaluateZonelessCompatibility({
        usesSignalsOrOnPush: true,
        mutatesStateOutsideZone: true,
        importsZoneJs: false,
      })
    ).toBe(false);
  });
});
