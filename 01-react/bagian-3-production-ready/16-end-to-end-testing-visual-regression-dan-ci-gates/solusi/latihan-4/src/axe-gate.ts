// File: src/axe-gate.ts
export interface AxeViolation {
  id: string;
  impact: 'minor' | 'moderate' | 'serious' | 'critical';
}

export function summarizeAxeGate(violations: readonly AxeViolation[]) {
  const blocking = violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );
  return {
    passed: blocking.length === 0,
    blockingRuleIds: blocking.map((v) => v.id),
  };
}
