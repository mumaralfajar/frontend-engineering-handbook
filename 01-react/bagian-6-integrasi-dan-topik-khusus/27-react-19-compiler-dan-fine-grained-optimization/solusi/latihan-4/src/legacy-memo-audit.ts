// File: src/legacy-memo-audit.ts
export function countManualMemoHooks(source: string): number {
  const matches = source.match(/\buse(?:Memo|Callback)\s*\(/g);
  return matches ? matches.length : 0;
}
