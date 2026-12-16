// File: src/boundary-rule.ts
export type LibType = 'feature' | 'data-access' | 'ui' | 'util';

const MATRIX: Record<LibType, readonly LibType[]> = {
  util: ['util'],
  ui: ['ui', 'util'],
  'data-access': ['data-access', 'util'],
  feature: ['feature', 'data-access', 'ui', 'util'],
};

export function isAllowedBoundaryImport(
  fromType: LibType,
  toType: LibType
): boolean {
  return MATRIX[fromType].includes(toType);
}
