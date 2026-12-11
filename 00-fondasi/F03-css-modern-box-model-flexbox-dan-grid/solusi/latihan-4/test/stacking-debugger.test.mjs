// File: test/stacking-debugger.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectContextTrigger, diagnoseTrappedOverlay } from '../src/stacking-debugger.mjs';

test('detectContextTrigger mendeteksi transform dan opacity sebagai pembuat stacking context baru', () => {
  assert.equal(detectContextTrigger({ opacity: 0.9 }).createsStackingContext, true);
  assert.equal(detectContextTrigger({ transform: 'scale(1)' }).createsStackingContext, true);
  assert.equal(detectContextTrigger({ position: 'relative' }).createsStackingContext, false);
});

test('diagnoseTrappedOverlay menjelaskan alasan overlay z-index 9999 kalah oleh header z-index 10', () => {
  const result = diagnoseTrappedOverlay({
    ancestors: [{ selector: '.animated-card', transform: 'translateY(0)' }],
    overlay: { selector: '.card-tooltip', position: 'absolute', zIndex: 9999 },
    rival: { selector: '.sticky-nav', position: 'sticky', zIndex: 10 },
  });
  assert.equal(result.winsVisualBattle, false);
  assert.equal(result.isZTrapped, true);
  assert.equal(result.blocker.selector, '.animated-card');
  assert.equal(result.blocker.zIndexInParent, 0);
  assert.match(result.fix, /portal/i);
});

test('diagnoseTrappedOverlay menang saat leluhur terluar z-index lebih tinggi & mendeteksi fixed di dalam transform+overflow', () => {
  const safe = diagnoseTrappedOverlay({
    ancestors: [
      { selector: '.shell', position: 'relative', zIndex: 30 },
      { selector: '.animated-card', transform: 'translateY(0)' },
    ],
    overlay: { selector: '.card-tooltip', position: 'absolute', zIndex: 5 },
    rival: { selector: '.sticky-nav', position: 'sticky', zIndex: 10 },
  });
  assert.equal(safe.isZTrapped, false);
  assert.equal(safe.winsVisualBattle, true);

  const trappedFixed = diagnoseTrappedOverlay({
    ancestors: [
      { selector: '.scroll-box', overflow: 'hidden' },
      { selector: '.transformed-card', transform: 'scale(1)' },
    ],
    overlay: { selector: '.fixed-menu', position: 'fixed', zIndex: 999 },
    rival: { selector: '.sticky-nav', position: 'sticky', zIndex: 10 },
  });
  assert.equal(trappedFixed.winsVisualBattle, false);
  assert.equal(trappedFixed.clippedAncestors[0].selector, '.scroll-box');
});
