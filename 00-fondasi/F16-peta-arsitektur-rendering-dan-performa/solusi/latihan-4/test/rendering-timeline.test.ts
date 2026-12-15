// File: test/rendering-timeline.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateRenderingTimelines } from '../src/rendering-timeline.ts';

test('simulateRenderingTimelines membuktikan Streaming SSR unggul TTFB dibanding Blocking SSR dan unggul LCP dibanding CSR', () => {
  const results = simulateRenderingTimelines({
    networkRttMs: 120,
    shellRenderMs: 30,
    slowApiQueryMs: 900,
    jsDownloadAndParseMs: 1600,
    clientFetchAfterJsMs: 1000,
    hydrationWorkMs: 220,
  });

  const [csr, blockingSsr, streamingSsr] = results;
  assert.ok(csr !== undefined && blockingSsr !== undefined && streamingSsr !== undefined);

  // CSR melewatkan budget LCP karena menunggu JS download + waterfall client fetch
  assert.equal(csr.withinLcpBudget, false);
  // Blocking SSR melambatkan TTFB (1050ms > 800ms) karena menahan HTML demi query lambat
  assert.ok(blockingSsr.ttfbMs > 800);
  // Streaming SSR menjaga TTFB cepat sekaligus LCP lolos budget <= 2500ms
  assert.ok(streamingSsr.ttfbMs < blockingSsr.ttfbMs);
  assert.equal(streamingSsr.withinLcpBudget, true);
  assert.ok(streamingSsr.lcpMs < csr.lcpMs);
});
