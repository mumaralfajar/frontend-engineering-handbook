// File: src/app/packages/ui-tokens/design-tokens.ts
export const FINCORE_DESIGN_TOKENS = {
  colorPrimary: '#0b4f6c',
  colorSuccess: '#166534',
  colorWarning: '#92400e',
  colorDanger: '#991b1b',
} as const;

export type FinCoreTone = 'primary' | 'success' | 'warning' | 'danger';
