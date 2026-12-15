// File: test/runtime-config.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { buildRuntimeEnvPayload, formatRuntimeEnvScript } from '../scripts/generate-runtime-env.mjs';
import { App } from '../src/app.tsx';
import { parseRuntimeEnv } from '../src/config/runtime-env.ts';

afterEach(() => {
  cleanup();
  delete window.__ENV__;
});

describe('Modul 22 — Runtime Config & Containerization', () => {
  it('memvalidasi window.__ENV__ yang sah dan membekukan objek hasilnya', () => {
    const parsed = parseRuntimeEnv({
      appEnv: 'staging',
      apiBaseUrl: 'https://staging-api.antrerapi.test/',
      tenantMode: 'subdomain',
      releaseVersion: '2026.12.0-rc.1',
    });

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.env.apiBaseUrl).toBe('https://staging-api.antrerapi.test');
      expect(Object.isFrozen(parsed.env)).toBe(true);
    }
  });

  it('menolak apiBaseUrl HTTP non-localhost agar koneksi production tetap terenkripsi', () => {
    const parsed = parseRuntimeEnv({
      appEnv: 'production',
      apiBaseUrl: 'http://api.antrerapi.test',
      tenantMode: 'path',
    });

    expect(parsed.ok).toBe(false);
  });

  it('generator env.js menolak variabel rahasia dan menghasilkan Object.freeze', () => {
    expect(() =>
      buildRuntimeEnvPayload({
        ANTRERAPI_APP_ENV: 'production',
        ANTRERAPI_API_SECRET: 'super-secret-do-not-expose',
      }),
    ).toThrow(/sensitif/i);

    const payload = buildRuntimeEnvPayload({
      ANTRERAPI_APP_ENV: 'production',
      ANTRERAPI_API_BASE_URL: 'https://prod-api.antrerapi.test',
      ANTRERAPI_TENANT_MODE: 'path',
      ANTRERAPI_RELEASE_VERSION: '2026.12.0',
    });
    const script = formatRuntimeEnvScript(payload);

    expect(script).toContain('window.__ENV__ = Object.freeze(');
    expect(script).toContain('https://prod-api.antrerapi.test');
  });

  it('menampilkan alert ketika window.__ENV__ hilang dan memperbarui UI saat simulasi staging', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole('alert').textContent).toMatch(/window\.__ENV__/i);

    await user.click(screen.getByRole('button', { name: /simulasi staging/i }));
    expect(screen.getByTestId('app-env').textContent).toBe('staging');
    expect(screen.getByTestId('api-base-url').textContent).toBe('https://staging-api.antrerapi.test');
  });
});
