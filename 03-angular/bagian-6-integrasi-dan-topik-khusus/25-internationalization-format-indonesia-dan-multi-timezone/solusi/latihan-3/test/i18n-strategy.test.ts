// File: test/i18n-strategy.test.ts
import { describe, expect, it } from 'vitest';
import { selectI18nStrategy } from '../src/i18n-strategy';

describe('M25 Latihan 3 · Pemilihan Strategi i18n', () => {
  it('memilih angular-localize untuk build statis dan transloco untuk switch runtime', () => {
    expect(
      selectI18nStrategy({ runtimeLanguageSwitch: false, localeCount: 2 })
    ).toBe('angular-localize');
    expect(
      selectI18nStrategy({ runtimeLanguageSwitch: true, localeCount: 2 })
    ).toBe('transloco');
  });
});
