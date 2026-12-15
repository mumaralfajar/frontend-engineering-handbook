// File: test/csp-auditor.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { auditCspHeader } from '../src/csp-auditor.ts';

test('auditCspHeader menolak unsafe-inline/unsafe-eval/wildcard dan meluluskan CSP ketat', () => {
  const weak = auditCspHeader("default-src 'self'; script-src 'self' 'unsafe-inline' *");
  assert.equal(weak.compliant, false);
  assert.ok(weak.violations.some((v) => v.includes("'unsafe-inline'")));
  assert.ok(weak.violations.some((v) => v.includes('wildcard')));
  assert.ok(weak.violations.some((v) => v.includes('object-src')));
  assert.ok(weak.violations.some((v) => v.includes('frame-ancestors')));

  const strong = auditCspHeader(
    "default-src 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'nonce-abc123def4567890' 'strict-dynamic'",
  );
  assert.deepEqual(strong, { compliant: true, violations: [] });
});
