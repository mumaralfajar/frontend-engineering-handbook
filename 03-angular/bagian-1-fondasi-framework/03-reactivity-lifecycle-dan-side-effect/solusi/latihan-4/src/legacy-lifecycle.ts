// File: src/legacy-lifecycle.ts

export function hasLegacyLifecycleHook(source: string): boolean {
  return /\b(?:ngOnChanges|ngDoCheck|markForCheck)\b/.test(source);
}
