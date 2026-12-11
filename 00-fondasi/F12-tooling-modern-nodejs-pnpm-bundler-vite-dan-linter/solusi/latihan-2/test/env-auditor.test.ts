// File: test/env-auditor.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { detectLeakedViteSecrets, parseClientEnv } from '../src/env-auditor.ts';

test('parseClientEnv meloloskan env publik dan mengizinkan secret non-VITE tetap di server', () => {
  const parsed = parseClientEnv({
    VITE_APP_TITLE: 'NusaMarket Web',
    VITE_API_ORIGIN: 'https://api.nusamarket.test',
    VITE_ENABLE_ANALYTICS: 'true',
    PAYMENT_WEBHOOK_SECRET: 'hanya-milik-server',
  });

  assert.deepEqual(parsed, {
    appTitle: 'NusaMarket Web',
    apiOrigin: 'https://api.nusamarket.test',
    enableAnalytics: true,
  });
});

test('detectLeakedViteSecrets memblokir VITE_PRIVATE_API_KEY atau VITE_DB_PASSWORD namun meloloskan PUBLIC', () => {
  const leaked = detectLeakedViteSecrets({
    VITE_PUBLIC_APP_ID: 'ok-id-saja',
    VITE_PRIVATE_API_KEY: 'bahaya-api-key',
    VITE_GATEWAY_SECRET: 'bahaya',
    VITE_ADMIN_PASSWORD: '123',
  });
  assert.deepEqual(leaked, [
    'VITE_PRIVATE_API_KEY',
    'VITE_GATEWAY_SECRET',
    'VITE_ADMIN_PASSWORD',
  ]);
  assert.throws(
    () =>
      parseClientEnv({
        VITE_API_ORIGIN: 'https://invalid host',
      }),
    TypeError,
  );
  assert.throws(
    () =>
      parseClientEnv({
        VITE_API_ORIGIN: 'https://api.nusamarket.test',
        VITE_SECRET_KEY: 'bocoran',
      }),
    /Dilarang mengekspos/,
  );
});
