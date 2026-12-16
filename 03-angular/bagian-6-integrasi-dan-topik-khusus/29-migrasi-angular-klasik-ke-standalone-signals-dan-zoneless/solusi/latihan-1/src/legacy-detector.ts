// File: src/legacy-detector.ts
export function detectLegacyAngularPatterns(source: string): string[] {
  const found: string[] = [];
  if (/@NgModule\b/.test(source)) found.push('@NgModule');
  if (/\*ngIf\b/.test(source)) found.push('*ngIf');
  if (/@Input\s*\(/.test(source)) found.push('@Input()');
  if (/\bNgZone\b/.test(source)) found.push('NgZone');
  return found;
}
