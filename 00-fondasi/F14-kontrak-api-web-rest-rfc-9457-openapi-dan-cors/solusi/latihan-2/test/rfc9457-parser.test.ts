// File: test/rfc9457-parser.test.ts
import assert from 'node:assert/strict';
import test from 'node:test';
import { mapResponseToUiError } from '../src/rfc9457-parser.ts';

test('mapResponseToUiError memetakan errors field RFC 9457 dan aman terhadap HTML 504', async () => {
  const problemRes = new Response(
    JSON.stringify({
      type: 'https://antrerapi.test/problems/validation',
      title: 'Input tidak valid',
      status: 422,
      detail: 'Mohon perbaiki kolom formulir.',
      errors: [
        { field: 'email', message: 'Format email salah' },
        { field: 'phone', message: 'Nomor wajib dimulai +62' },
      ],
    }),
    { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
  );

  const report = await mapResponseToUiError(problemRes);
  assert.equal(report.status, 422);
  assert.equal(report.bannerMessage, 'Mohon perbaiki kolom formulir.');
  assert.deepEqual(report.fieldErrors, {
    email: 'Format email salah',
    phone: 'Nomor wajib dimulai +62',
  });

  const htmlRes = new Response('<html>504 Gateway Timeout</html>', {
    status: 504,
    headers: { 'Content-Type': 'text/html' },
  });
  const htmlReport = await mapResponseToUiError(htmlRes);
  assert.equal(htmlReport.status, 504);
  assert.equal(htmlReport.type, 'about:blank');
  assert.deepEqual(htmlReport.fieldErrors, {});
});
