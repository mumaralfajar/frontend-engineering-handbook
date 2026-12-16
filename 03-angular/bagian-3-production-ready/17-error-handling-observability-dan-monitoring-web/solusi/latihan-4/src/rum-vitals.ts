// File: src/rum-vitals.ts
export interface WebVitalMetricPayload {
  readonly serviceName: 'fincore-portal';
  readonly metric: 'INP' | 'LCP' | 'CLS';
  readonly value: number;
  readonly route: string;
}

export function formatWebVitalMetric(
  metric: 'INP' | 'LCP' | 'CLS',
  value: number,
  route: string
): WebVitalMetricPayload {
  return {
    serviceName: 'fincore-portal',
    metric,
    value: Number(value.toFixed(3)),
    route: route.split('?')[0] || '/',
  };
}
