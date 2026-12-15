// File: src/cwv-budget.ts
export type VitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalsSample {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
  readonly ttfbMs: number;
}

export interface WebVitalsReport {
  readonly lcp: VitalRating;
  readonly inp: VitalRating;
  readonly cls: VitalRating;
  readonly ttfb: VitalRating;
  readonly coreWebVitalsPassed: boolean;
}

export interface BundleChunkMetric {
  readonly name: string;
  readonly gzipKb: number;
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`Metrik ${label} wajib bilangan non-negatif valid.`);
  }
}

function classifyThreshold(value: number, goodMax: number, needsImprovementMax: number): VitalRating {
  if (value <= goodMax) return 'good';
  if (value <= needsImprovementMax) return 'needs-improvement';
  return 'poor';
}

export function evaluateCoreWebVitals(sample: WebVitalsSample): WebVitalsReport {
  assertNonNegativeFinite(sample.lcpMs, 'LCP');
  assertNonNegativeFinite(sample.inpMs, 'INP');
  assertNonNegativeFinite(sample.cls, 'CLS');
  assertNonNegativeFinite(sample.ttfbMs, 'TTFB');

  const lcp = classifyThreshold(sample.lcpMs, 2500, 4000);
  const inp = classifyThreshold(sample.inpMs, 200, 500);
  const cls = classifyThreshold(sample.cls, 0.1, 0.25);
  const ttfb = classifyThreshold(sample.ttfbMs, 800, 1800);

  return {
    lcp,
    inp,
    cls,
    ttfb,
    coreWebVitalsPassed: lcp === 'good' && inp === 'good' && cls === 'good',
  };
}

export function auditInitialJsBudget(
  chunks: readonly BundleChunkMetric[],
  maxInitialGzipKb = 170,
): {
  readonly totalGzipKb: number;
  readonly maxInitialGzipKb: number;
  readonly withinBudget: boolean;
  readonly excessKb: number;
} {
  assertNonNegativeFinite(maxInitialGzipKb, 'maxInitialGzipKb');
  let totalGzipKb = 0;
  for (const chunk of chunks) {
    assertNonNegativeFinite(chunk.gzipKb, `chunk(${chunk.name})`);
    totalGzipKb += chunk.gzipKb;
  }
  const roundedTotal = Number(totalGzipKb.toFixed(2));
  const excessKb = Number(Math.max(0, roundedTotal - maxInitialGzipKb).toFixed(2));
  return {
    totalGzipKb: roundedTotal,
    maxInitialGzipKb,
    withinBudget: roundedTotal <= maxInitialGzipKb,
    excessKb,
  };
}
