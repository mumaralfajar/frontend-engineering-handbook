// File: test/css-layout.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeGridTracks,
  computeBoxMetrics,
  createsStackingContext,
  diagnoseStackingContext,
  evaluateClamp,
  resolveMarginCollapse,
} from '../src/css-layout-analyzer.mjs';
import { createLayoutServer } from '../src/server.mjs';

test('computeBoxMetrics menghitung perbedaan content-box vs border-box secara akurat', () => {
  const borderBox = computeBoxMetrics({
    widthPx: 300,
    paddingInline: 20,
    borderInline: 2,
    boxSizing: 'border-box',
  });
  assert.equal(borderBox.totalBoxWidthPx, 300);
  assert.equal(borderBox.contentWidthPx, 256);

  const contentBox = computeBoxMetrics({
    widthPx: 300,
    paddingInline: 20,
    borderInline: 2,
    boxSizing: 'content-box',
  });
  assert.equal(contentBox.contentWidthPx, 300);
  assert.equal(contentBox.totalBoxWidthPx, 344);
});

test('resolveMarginCollapse menangani margin positif, negatif, campuran, dan konteks flex/grid', () => {
  assert.deepEqual(resolveMarginCollapse(24, 16), {
    effectiveGapPx: 24,
    collapsed: true,
    rule: 'max-positive',
  });
  assert.deepEqual(resolveMarginCollapse(-12, -20), {
    effectiveGapPx: -20,
    collapsed: true,
    rule: 'min-negative',
  });
  assert.deepEqual(resolveMarginCollapse(24, -8), {
    effectiveGapPx: 16,
    collapsed: true,
    rule: 'sum-opposite-signs',
  });
  assert.deepEqual(resolveMarginCollapse(24, 16, { flexOrGridParent: true }), {
    effectiveGapPx: 40,
    collapsed: false,
    rule: 'flex-or-grid-formatting-context',
  });
});

test('evaluateClamp menjepit hasil ke batas min, preferred, dan max', () => {
  const mobile = evaluateClamp({
    minPx: 20,
    preferredBasePx: 16,
    preferredVw: 2,
    maxPx: 36,
    viewportWidthPx: 150,
  });
  assert.equal(mobile.activeBound, 'min');
  assert.equal(mobile.clampedPx, 20);

  const tablet = evaluateClamp({
    minPx: 20,
    preferredBasePx: 16,
    preferredVw: 2,
    maxPx: 36,
    viewportWidthPx: 700,
  });
  assert.equal(tablet.activeBound, 'preferred');
  assert.equal(tablet.clampedPx, 30);

  const desktop = evaluateClamp({
    minPx: 20,
    preferredBasePx: 16,
    preferredVw: 2,
    maxPx: 36,
    viewportWidthPx: 1440,
  });
  assert.equal(desktop.activeBound, 'max');
  assert.equal(desktop.clampedPx, 36);
});

test('createsStackingContext mengenali pemicu transform, opacity < 1, fixed, dan isolation', () => {
  assert.equal(createsStackingContext({ position: 'relative' }).createsContext, false);
  assert.equal(createsStackingContext({ position: 'fixed' }).createsContext, true);
  assert.equal(createsStackingContext({ transform: 'translateZ(0)' }).createsContext, true);
  assert.equal(createsStackingContext({ opacity: 0.99 }).createsContext, true);
  assert.equal(createsStackingContext({ isolation: 'isolate' }).createsContext, true);
  assert.equal(
    createsStackingContext({ isFlexOrGridItem: true, zIndex: 2 }).createsContext,
    true,
  );
});

test('diagnoseStackingContext mendeteksi tooltip z-index 9999 yang terjebak di leluhur z-index 1', () => {
  const report = diagnoseStackingContext({
    ancestorChain: [
      { selector: '.sidebar', position: 'relative', zIndex: 1, transform: 'translateZ(0)' },
    ],
    overlay: { selector: '.tooltip', position: 'absolute', zIndex: 9999 },
    competitor: { selector: '.topbar', position: 'sticky', zIndex: 10 },
  });

  assert.equal(report.trapped, true);
  assert.equal(report.trappedByStacking, true);
  assert.equal(report.limitingAncestor.selector, '.sidebar');
  assert.ok(report.recommendations.length >= 2);
});

test('diagnoseStackingContext melaporkan tidak terjebak bila leluhur berada di atas kompetitor dan tanpa klip', () => {
  const report = diagnoseStackingContext({
    ancestorChain: [{ selector: '.shell', position: 'relative', zIndex: 50, overflow: 'visible' }],
    overlay: { selector: '.popover', position: 'absolute', zIndex: 5 },
    competitor: { selector: '.topbar', position: 'sticky', zIndex: 10 },
  });

  assert.equal(report.trapped, false);
  assert.equal(report.trappedByStacking, false);
});

test('analyzeGridTracks membedakan perilaku auto-fit vs auto-fill dan menjaga container sempit', () => {
  const fit = analyzeGridTracks({
    containerWidthPx: 1000,
    minTrackPx: 200,
    gapPx: 20,
    mode: 'auto-fit',
    itemCount: 2,
  });
  assert.equal(fit.totalTrackSlots, 4);
  assert.equal(fit.renderedColumns, 2);
  assert.equal(fit.collapsedEmptyTracks, 2);
  assert.equal(fit.columnWidthPx, 490);

  const fill = analyzeGridTracks({
    containerWidthPx: 1000,
    minTrackPx: 200,
    gapPx: 20,
    mode: 'auto-fill',
    itemCount: 2,
  });
  assert.equal(fill.renderedColumns, 4);
  assert.equal(fill.collapsedEmptyTracks, 0);
  assert.equal(fill.columnWidthPx, 235);

  const narrow = analyzeGridTracks({
    containerWidthPx: 200,
    minTrackPx: 260,
    gapPx: 16,
    mode: 'auto-fit',
    itemCount: 3,
  });
  assert.equal(narrow.guardedMinPx, 200);
  assert.equal(narrow.renderedColumns, 1);
});

test('server F03 menyajikan index.html, layout.css, health check, dan layout-metrics API', async (t) => {
  const server = createLayoutServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.module, 'F03');

  const cssRes = await fetch(`${baseUrl}/layout.css`);
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.headers.get('content-type'), /text\/css/);
  const cssText = await cssRes.text();
  assert.match(cssText, /grid-template-rows:\s*subgrid/);

  const apiRes = await fetch(`${baseUrl}/api/layout-metrics?width=960&items=2`);
  assert.equal(apiRes.status, 200);
  const metrics = await apiRes.json();
  assert.equal(metrics.autoFit.renderedColumns, 2);
  assert.equal(metrics.autoFill.renderedColumns, 3);

  const badRes = await fetch(`${baseUrl}/api/layout-metrics?width=0&items=2`);
  assert.equal(badRes.status, 400);

  const nanWidthRes = await fetch(`${baseUrl}/api/layout-metrics?width=abc&items=2`);
  assert.equal(nanWidthRes.status, 400);

  const nanItemsRes = await fetch(`${baseUrl}/api/layout-metrics?width=960&items=abc`);
  assert.equal(nanItemsRes.status, 400);
});

test('diagnoseStackingContext mendeteksi klip overflow pada non-fixed serta fixed di bawah transform', () => {
  const clipped = diagnoseStackingContext({
    ancestorChain: [{ selector: '.table-wrap', overflow: 'hidden' }],
    overlay: { selector: '.dropdown', position: 'absolute', zIndex: 50 },
    competitor: { selector: '.header', position: 'sticky', zIndex: 10 },
  });
  assert.equal(clipped.trapped, true);
  assert.equal(clipped.clippedByOverflow, true);
  assert.equal(clipped.clippers[0].selector, '.table-wrap');

  const fixedFree = diagnoseStackingContext({
    ancestorChain: [{ selector: '.table-wrap', overflow: 'hidden' }],
    overlay: { selector: '.modal', position: 'fixed', zIndex: 50 },
    competitor: { selector: '.header', position: 'sticky', zIndex: 10 },
  });
  assert.equal(fixedFree.clippedByOverflow, false);

  const fixedTrappedByTransform = diagnoseStackingContext({
    ancestorChain: [
      { selector: '.outer-clip', overflow: 'hidden' },
      { selector: '.transformed', transform: 'translateZ(0)' },
    ],
    overlay: { selector: '.modal', position: 'fixed', zIndex: 50 },
    competitor: { selector: '.header', position: 'sticky', zIndex: 10 },
  });
  assert.equal(fixedTrappedByTransform.trapped, true);
  assert.equal(fixedTrappedByTransform.clippedByOverflow, true);
});

test('diagnoseStackingContext menangani rantai multi-leluhur dan seri z-index di DOM berikutnya', () => {
  const outerWins = diagnoseStackingContext({
    ancestorChain: [
      { selector: '.shell', position: 'relative', zIndex: 50 },
      { selector: '.card', transform: 'scale(1)' },
    ],
    overlay: { selector: '.popover', position: 'absolute', zIndex: 20 },
    competitor: { selector: '.topbar', position: 'sticky', zIndex: 10 },
  });
  assert.equal(outerWins.trapped, false);

  const tieLaterWins = diagnoseStackingContext({
    ancestorChain: [{ selector: '.sidebar', position: 'relative', zIndex: 10 }],
    overlay: { selector: '.dropdown', position: 'absolute', zIndex: 99 },
    competitor: { selector: '.topbar', position: 'sticky', zIndex: 10 },
    competitorLaterInDom: true,
  });
  assert.equal(tieLaterWins.trappedByStacking, true);
});

test('validasi batas argumen melempar RangeError saat parameter tidak valid atau NaN', () => {
  assert.throws(() => computeBoxMetrics({ widthPx: -10 }), RangeError);
  assert.throws(
    () => evaluateClamp({ minPx: 32, preferredBasePx: 16, preferredVw: 1, maxPx: 18, viewportWidthPx: 800 }),
    RangeError,
  );
  assert.throws(
    () => analyzeGridTracks({ containerWidthPx: NaN, minTrackPx: 200, mode: 'auto-fit' }),
    RangeError,
  );
});
