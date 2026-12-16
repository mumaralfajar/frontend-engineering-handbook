// File: src/i18n-strategy.ts
export interface I18nRequirements {
  readonly runtimeLanguageSwitch: boolean;
  readonly localeCount: number;
}

export function selectI18nStrategy(
  req: I18nRequirements
): 'angular-localize' | 'transloco' {
  if (req.runtimeLanguageSwitch || req.localeCount > 5) {
    return 'transloco';
  }
  return 'angular-localize';
}
