// File: test/box-clamp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFluidClamp, compareBoxModels, remToPx } from '../src/box-clamp.mjs';

test('compareBoxModels menunjukkan overflow lebar pada content-box dibanding border-box', () => {
  const res = compareBoxModels({ widthPx: 320, paddingInlinePx: 16, borderInlinePx: 2 });
  assert.equal(res.contentBoxTotalPx, 356);
  assert.equal(res.borderBoxTotalPx, 320);
  assert.equal(res.borderBoxInnerContentPx, 284);
});

test('calculateFluidClamp menyesuaikan rootFontSize 20px untuk aksesibilitas browser', () => {
  assert.equal(remToPx(1.5, 20), 30);
  const fluid = calculateFluidClamp({
    minRem: 1.25,
    baseRem: 1,
    slopeVw: 2,
    maxRem: 2,
    viewportWidthPx: 600,
    rootFontSizePx: 16,
  });
  assert.equal(fluid.preferredPx, 28);
  assert.equal(fluid.resolvedPx, 28);
  assert.equal(fluid.boundedBy, 'preferred');
});
