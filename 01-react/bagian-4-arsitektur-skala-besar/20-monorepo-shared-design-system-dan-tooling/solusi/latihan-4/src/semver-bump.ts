// File: src/semver-bump.ts
export type ChangeKind = 'patch' | 'minor' | 'major';

export function evaluateSemverBump(changes: readonly ChangeKind[]): ChangeKind {
  if (changes.includes('major')) return 'major';
  if (changes.includes('minor')) return 'minor';
  return 'patch';
}
