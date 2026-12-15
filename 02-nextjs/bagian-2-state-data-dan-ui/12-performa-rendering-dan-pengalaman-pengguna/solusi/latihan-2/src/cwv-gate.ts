// File: src/cwv-gate.ts
export function rateWebVitals(lcpMs: number, inpMs: number, cls: number) {
  return {
    lcp: lcpMs <= 2500 ? 'good' : lcpMs <= 4000 ? 'needs-improvement' : 'poor',
    inp: inpMs <= 200 ? 'good' : inpMs <= 500 ? 'needs-improvement' : 'poor',
    cls: cls <= 0.1 ? 'good' : cls <= 0.25 ? 'needs-improvement' : 'poor',
  } as const;
}
