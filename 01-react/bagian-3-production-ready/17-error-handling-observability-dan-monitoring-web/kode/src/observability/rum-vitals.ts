// File: src/observability/rum-vitals.ts
export type WebVitalName = 'LCP' | 'INP' | 'CLS';
export type WebVitalRating = 'good' | 'needs-improvement' | 'poor';

export interface WebVitalSample {
  name: WebVitalName;
  value: number;
  rating: WebVitalRating;
  route: string;
}

const THRESHOLDS: Record<WebVitalName, readonly [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
};

export function rateWebVital(name: WebVitalName, value: number): WebVitalRating {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`Nilai metrik ${name} wajib angka >= 0.`);
  }
  const [goodLimit, poorLimit] = THRESHOLDS[name];
  if (value <= goodLimit) return 'good';
  if (value <= poorLimit) return 'needs-improvement';
  return 'poor';
}

export function createWebVitalSample(
  name: WebVitalName,
  value: number,
  route: string,
): WebVitalSample {
  return {
    name,
    value,
    rating: rateWebVital(name, value),
    route,
  };
}
