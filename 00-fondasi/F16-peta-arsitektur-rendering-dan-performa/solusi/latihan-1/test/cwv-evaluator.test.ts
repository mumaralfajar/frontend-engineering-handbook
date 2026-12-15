// File: test/cwv-evaluator.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluatePageVitals } from '../src/cwv-evaluator.ts';

test('evaluatePageVitals mengklasifikasi LCP/INP/CLS/TTFB dan status agregat CWV', () => {
  const optimal = evaluatePageVitals({ lcpMs: 2100, inpMs: 140, cls: 0.05, ttfbMs: 500 });
  assert.equal(optimal.passedCoreWebVitals, true);
  assert.deepEqual(optimal.failingMetrics, []);

  // TTFB lambat saja belum menggagalkan CWV inti bila LCP/INP/CLS masih masuk ambang good,
  // namun tetap terdeteksi pada ratings.ttfb
  const highTtfbOnly = evaluatePageVitals({ lcpMs: 2400, inpMs: 180, cls: 0.08, ttfbMs: 1200 });
  assert.equal(highTtfbOnly.ratings.ttfb, 'needs-improvement');
  assert.equal(highTtfbOnly.passedCoreWebVitals, true);

  const failed = evaluatePageVitals({ lcpMs: 4100, inpMs: 260, cls: 0.09, ttfbMs: 1900 });
  assert.equal(failed.ratings.lcp, 'poor');
  assert.equal(failed.ratings.inp, 'needs-improvement');
  assert.equal(failed.ratings.ttfb, 'poor');
  assert.deepEqual(failed.failingMetrics, ['LCP', 'INP']);
  assert.equal(failed.passedCoreWebVitals, false);
});
