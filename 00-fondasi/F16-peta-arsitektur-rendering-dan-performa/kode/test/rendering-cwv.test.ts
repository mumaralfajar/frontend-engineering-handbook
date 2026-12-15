// File: test/rendering-cwv.test.ts
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { auditInitialJsBudget, evaluateCoreWebVitals } from '../src/cwv-budget.ts';
import { recommendRenderingStrategy } from '../src/rendering-advisor.ts';
import { createRenderingDemoServer } from '../src/ssr-stream-demo.ts';

test('recommendRenderingStrategy memetakan profil halaman ke spektrum rendering dan 3 track', () => {
  const docs = recommendRenderingStrategy({
    routeName: '/panduan',
    needsSeo: true,
    personalizedPerUser: false,
    mutationRate: 'static',
    hasSlowDataSection: false,
  });
  assert.equal(docs.strategy, 'SSG');

  const catalog = recommendRenderingStrategy({
    routeName: '/katalog',
    needsSeo: true,
    personalizedPerUser: false,
    mutationRate: 'hourly',
    hasSlowDataSection: false,
  });
  assert.equal(catalog.strategy, 'ISR');
  assert.match(catalog.trackMapping.nextjs16AppRouter, /use cache/);

  const pdp = recommendRenderingStrategy({
    routeName: '/produk/1',
    needsSeo: true,
    personalizedPerUser: true,
    mutationRate: 'realtime',
    hasSlowDataSection: true,
  });
  assert.equal(pdp.strategy, 'PPR');
  assert.match(pdp.trackMapping.angular22, /@defer/);
});

test('evaluateCoreWebVitals dan auditInitialJsBudget menilai ambang batas resmi dengan akurat', () => {
  const pass = evaluateCoreWebVitals({ lcpMs: 2500, inpMs: 200, cls: 0.1, ttfbMs: 800 });
  assert.equal(pass.lcp, 'good');
  assert.equal(pass.inp, 'good');
  assert.equal(pass.cls, 'good');
  assert.equal(pass.coreWebVitalsPassed, true);

  const slow = evaluateCoreWebVitals({ lcpMs: 4200, inpMs: 320, cls: 0.28, ttfbMs: 900 });
  assert.equal(slow.lcp, 'poor');
  assert.equal(slow.inp, 'needs-improvement');
  assert.equal(slow.cls, 'poor');
  assert.equal(slow.coreWebVitalsPassed, false);

  assert.throws(
    () => evaluateCoreWebVitals({ lcpMs: -1, inpMs: 100, cls: 0, ttfbMs: 100 }),
    RangeError,
  );

  const budgetFail = auditInitialJsBudget(
    [
      { name: 'vendor', gzipKb: 140 },
      { name: 'heavy-chart', gzipKb: 80 },
    ],
    170,
  );
  assert.equal(budgetFail.withinBudget, false);
  assert.equal(budgetFail.excessKb, 50);
});

test('Streaming SSR mengirim chunk shell lebih cepat daripada Blocking SSR', async (t) => {
  const server = createRenderingDemoServer({ shellDelayMs: 10, blockingDataDelayMs: 80 });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(
    () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections?.();
        server.close(() => resolve());
      }),
  );

  const addr = server.address();
  assert.ok(typeof addr === 'object' && addr !== null);
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const ssrStart = performance.now();
  const ssrRes = await fetch(`${baseUrl}/ssr`);
  const ssrHtml = await ssrRes.text();
  const ssrElapsed = performance.now() - ssrStart;
  assert.match(ssrHtml, /Ulasan Terverifikasi/);
  assert.ok(ssrElapsed >= 65);

  const streamStart = performance.now();
  const streamRes = await fetch(`${baseUrl}/stream`);
  const reader = streamRes.body?.getReader();
  assert.ok(reader !== undefined);

  let firstChunkElapsed = -1;
  const decoder = new TextDecoder();
  let streamHtml = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (firstChunkElapsed < 0) {
      firstChunkElapsed = performance.now() - streamStart;
    }
    streamHtml += decoder.decode(value, { stream: true });
  }
  streamHtml += decoder.decode();

  assert.ok(firstChunkElapsed >= 0 && firstChunkElapsed < ssrElapsed);
  assert.match(streamHtml, /Memuat ulasan/);
  assert.match(streamHtml, /Ulasan Terverifikasi/);
});
