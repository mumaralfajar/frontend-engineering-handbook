// File: test/crp-auditor.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { auditCriticalRenderingPath } from '../src/crp-auditor.mjs';

describe('Latihan 4 · Auditor Critical Rendering Path', () => {
  it('mendeteksi external script sinkron di head dan inline script setelah stylesheet', () => {
    const badHtml = `
      <!doctype html>
      <html>
        <head>
          <link rel="stylesheet" href="/app.css" />
          <script>window.BOOT = true;</script>
          <script src="/analytics.js"></script>
        </head>
        <body><h1>Halo</h1></body>
      </html>
    `;
    const report = auditCriticalRenderingPath(badHtml);
    assert.equal(report.ok, false);
    const codes = report.findings.map((f) => f.code);
    assert.ok(codes.includes('INLINE_SCRIPT_AFTER_CSS'));
    assert.ok(codes.includes('PARSER_BLOCKING_SCRIPT'));
  });

  it('meloloskan script type="module" dan script defer', () => {
    const goodHtml = `
      <!doctype html>
      <html>
        <head>
          <link rel="stylesheet" href="/app.css" />
          <script type="module" src="/main.js"></script>
          <script defer src="/telemetry.js"></script>
        </head>
        <body><h1>Siap</h1></body>
      </html>
    `;
    const report = auditCriticalRenderingPath(goodHtml);
    assert.equal(report.ok, true);
    assert.equal(report.findings.length, 0);
  });
});
