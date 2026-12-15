// File: src/cwv-evaluator.ts
export type MetricRating = 'good' | 'needs-improvement' | 'poor';

export interface PageVitalsInput {
  readonly lcpMs: number;
  readonly inpMs: number;
  readonly cls: number;
  readonly ttfbMs: number;
}

export interface EvaluatedVitals {
  readonly ratings: {
    readonly lcp: MetricRating;
    readonly inp: MetricRating;
    readonly cls: MetricRating;
    readonly ttfb: MetricRating;
  };
  readonly passedCoreWebVitals: boolean;
  readonly failingMetrics: readonly string[];
}

function validateMetric(val: number, name: string): void {
  if (!Number.isFinite(val) || val < 0) {
    throw new RangeError(`Metrik ${name} tidak boleh negatif atau NaN.`);
  }
}

function score(val: number, goodLimit: number, poorStart: number): MetricRating {
  if (val <= goodLimit) return 'good';
  if (val <= poorStart) return 'needs-improvement';
  return 'poor';
}

export function evaluatePageVitals(input: PageVitalsInput): EvaluatedVitals {
  validateMetric(input.lcpMs, 'LCP');
  validateMetric(input.inpMs, 'INP');
  validateMetric(input.cls, 'CLS');
  validateMetric(input.ttfbMs, 'TTFB');

  const ratings = {
    lcp: score(input.lcpMs, 2500, 4000),
    inp: score(input.inpMs, 200, 500),
    cls: score(input.cls, 0.1, 0.25),
    ttfb: score(input.ttfbMs, 800, 1800),
  } as const;

  const failingMetrics: string[] = [];
  if (ratings.lcp !== 'good') failingMetrics.push('LCP');
  if (ratings.inp !== 'good') failingMetrics.push('INP');
  if (ratings.cls !== 'good') failingMetrics.push('CLS');

  return {
    ratings,
    passedCoreWebVitals: failingMetrics.length === 0,
    failingMetrics,
  };
}
