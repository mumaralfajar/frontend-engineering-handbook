// File: src/layer-order.ts
export type FinCoreLayer = 'base' | 'material' | 'utilities';

export function isValidLayerPrecedence(
  declared: readonly FinCoreLayer[]
): boolean {
  const expected: readonly FinCoreLayer[] = ['base', 'material', 'utilities'];
  return (
    declared.length === expected.length &&
    declared.every((layer, idx) => layer === expected[idx])
  );
}
