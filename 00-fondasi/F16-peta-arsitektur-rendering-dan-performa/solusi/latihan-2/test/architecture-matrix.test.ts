// File: test/architecture-matrix.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { selectTrackArchitecture } from '../src/architecture-matrix.ts';

test('selectTrackArchitecture memilih strategi rendering & padanan 3 track dengan tepat', () => {
  const adminPortal = selectTrackArchitecture({
    isAuthenticatedOnly: true,
    requiresSeo: false,
    contentFreshness: 'per-request',
    mixesFastShellAndSlowData: false,
  });
  assert.equal(adminPortal.pattern, 'CSR');

  const legalDocs = selectTrackArchitecture({
    isAuthenticatedOnly: false,
    requiresSeo: true,
    contentFreshness: 'static',
    mixesFastShellAndSlowData: false,
  });
  assert.equal(legalDocs.pattern, 'SSG');

  const promoLanding = selectTrackArchitecture({
    isAuthenticatedOnly: false,
    requiresSeo: true,
    contentFreshness: 'periodic',
    mixesFastShellAndSlowData: false,
  });
  assert.equal(promoLanding.pattern, 'ISR');

  const pdpMixed = selectTrackArchitecture({
    isAuthenticatedOnly: false,
    requiresSeo: true,
    contentFreshness: 'per-request',
    mixesFastShellAndSlowData: true,
  });
  assert.equal(pdpMixed.pattern, 'PPR');
});
