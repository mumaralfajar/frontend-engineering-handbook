// File: src/vitals-budget.ts
export interface VitalsInput {
  lcpMs: number;
  inpMs: number;
  cls: number;
}

export function checkVitalsBudget(input: VitalsInput): {
  passed: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  if (input.lcpMs > 2500) {
    violations.push('LCP melebihi 2500ms');
  }
  if (input.inpMs > 200) {
    violations.push('INP melebihi 200ms');
  }
  if (input.cls > 0.1) {
    violations.push('CLS melebihi 0.1');
  }
  return { passed: violations.length === 0, violations };
}
