// File: src/enzyme-audit.ts
export function detectEnzymeUsage(testSource: string): boolean {
  return /\b(?:shallow|mount)\s*\(/.test(testSource) && /from\s+['"]enzyme['"]/.test(testSource);
}
