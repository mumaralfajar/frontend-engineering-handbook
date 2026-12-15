// File: src/barrel-audit.ts
export function hasWildcardReexport(indexContent: string): boolean {
  return /\bexport\s+\*\s+from\b/.test(indexContent);
}
