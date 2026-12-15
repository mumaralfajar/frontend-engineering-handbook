// File: src/lib/web-vitals-budget.ts
export type VitalsRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
}

export function evaluateLcp(lcpMs: number): VitalsRating {
  if (lcpMs <= 2500) return 'good';
  if (lcpMs <= 4000) return 'needs-improvement';
  return 'poor';
}

export function evaluateInp(inpMs: number): VitalsRating {
  if (inpMs <= 200) return 'good';
  if (inpMs <= 500) return 'needs-improvement';
  return 'poor';
}

export function evaluateCls(cls: number): VitalsRating {
  if (cls <= 0.1) return 'good';
  if (cls <= 0.25) return 'needs-improvement';
  return 'poor';
}

export function isWebVitalsBudgetPassing(sample: WebVitalsSample): boolean {
  return (
    evaluateLcp(sample.lcpMs) === 'good' &&
    evaluateInp(sample.inpMs) === 'good' &&
    evaluateCls(sample.cls) === 'good'
  );
}

export function auditClientBoundary(source: string): readonly string[] {
  const findings: string[] = [];
  if (/['"]use client['"]/.test(source) && source.includes('export default function RootLayout')) {
    findings.push('RootLayout tidak boleh ditandai use client.');
  }
  return findings;
}
