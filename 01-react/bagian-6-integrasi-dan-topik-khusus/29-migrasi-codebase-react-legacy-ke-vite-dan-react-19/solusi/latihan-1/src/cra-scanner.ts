// File: src/cra-scanner.ts
export function findCraBlockers(source: string): readonly string[] {
  const hits: string[] = [];
  if (/\bprocess\.env\.REACT_APP_/.test(source)) hits.push('REACT_APP_ENV');
  if (/\bReactDOM\.render\s*\(/.test(source)) hits.push('LEGACY_REACTDOM_RENDER');
  return hits;
}
