// File: src/a11y-gate.ts
export interface AxeViolation {
  readonly id: string;
  readonly impact: 'minor' | 'moderate' | 'serious' | 'critical';
}

export function hasBlockingA11yViolation(
  violations: readonly AxeViolation[]
): boolean {
  return violations.some(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );
}
