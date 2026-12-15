// File: src/rum-batcher.ts
export type VitalMetric = 'LCP' | 'INP' | 'CLS';

export function evaluateWebVital(metric: VitalMetric, value: number) {
  if (metric === 'LCP') return value <= 2500 ? 'good' : value <= 4000 ? 'needs-improvement' : 'poor';
  if (metric === 'INP') return value <= 200 ? 'good' : value <= 500 ? 'needs-improvement' : 'poor';
  return value <= 0.1 ? 'good' : value <= 0.25 ? 'needs-improvement' : 'poor';
}

export function createRumBatcher<T>() {
  let queue: T[] = [];
  return {
    record(sample: T) {
      queue.push(sample);
    },
    flush(): T[] {
      const batch = queue;
      queue = [];
      return batch;
    },
  };
}
