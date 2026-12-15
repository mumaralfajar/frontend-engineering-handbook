// File: src/lib/ci-gates.ts
export interface RouteGateReport {
  readonly status: number;
  readonly consoleErrors: readonly string[];
  readonly clientJsKb: number;
  readonly maxBudgetKb: number;
}

export function evaluateProductionGate(report: RouteGateReport): {
  readonly passed: boolean;
  readonly reasons: readonly string[];
} {
  const reasons: string[] = [];
  if (report.status >= 400) {
    reasons.push(`Status HTTP tidak sehat: ${report.status}`);
  }
  if (report.consoleErrors.length > 0) {
    reasons.push(`Terdapat ${report.consoleErrors.length} console/hydration error.`);
  }
  if (report.clientJsKb > report.maxBudgetKb) {
    reasons.push(`Client JS ${report.clientJsKb} KB melebihi budget ${report.maxBudgetKb} KB.`);
  }
  return { passed: reasons.length === 0, reasons };
}
