// File: src/scroll-strategy.ts
export type OverlayKind = 'modal-dialog' | 'dropdown-menu' | 'tooltip';

export function selectCdkScrollStrategy(
  kind: OverlayKind
): 'block' | 'reposition' | 'close' {
  if (kind === 'modal-dialog') return 'block';
  if (kind === 'dropdown-menu') return 'close';
  return 'reposition';
}
