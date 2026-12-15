// File: src/app.tsx
import { useState } from 'react';
import { getRuntimeEnv, parseRuntimeEnv, type AppEnv } from './config/runtime-env.ts';

const PRESETS: Record<AppEnv, unknown> = {
  development: {
    appEnv: 'development',
    apiBaseUrl: 'https://api.antrerapi.test',
    tenantMode: 'subdomain',
    releaseVersion: '2026.12.0-dev',
  },
  staging: {
    appEnv: 'staging',
    apiBaseUrl: 'https://staging-api.antrerapi.test',
    tenantMode: 'subdomain',
    releaseVersion: '2026.12.0-rc.1',
  },
  production: {
    appEnv: 'production',
    apiBaseUrl: 'https://prod-api.antrerapi.test',
    tenantMode: 'path',
    releaseVersion: '2026.12.0',
  },
};

export function App() {
  const [result, setResult] = useState(() => getRuntimeEnv());

  function simulateContainerEnv(envKey: AppEnv) {
    setResult(parseRuntimeEnv(PRESETS[envKey]));
  }

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · Build Once, Deploy Anywhere</span>
        <h1>Containerization &amp; Runtime Config</h1>
        <p>
          Image Docker hanya di-build satu kali. Saat container dijalankan di staging atau production,
          entrypoint Nginx menulis <code>/env.js</code> tanpa me-rebuild bundle JavaScript.
        </p>

        <div className="controls" aria-label="Simulasi pergantian runtime environment">
          <button type="button" onClick={() => simulateContainerEnv('development')}>
            Simulasi Development
          </button>
          <button type="button" onClick={() => simulateContainerEnv('staging')}>
            Simulasi Staging
          </button>
          <button type="button" className="secondary" onClick={() => simulateContainerEnv('production')}>
            Simulasi Production
          </button>
        </div>
      </section>

      {result.ok ? (
        <section className="panel" aria-label="Konfigurasi runtime aktif">
          <h2>Konfigurasi Runtime Aktif</h2>
          <div className="grid">
            <article className="card">
              <strong>Environment</strong>
              <p data-testid="app-env">{result.env.appEnv}</p>
            </article>
            <article className="card">
              <strong>API Base URL</strong>
              <p data-testid="api-base-url">{result.env.apiBaseUrl}</p>
            </article>
            <article className="card">
              <strong>Tenant Mode</strong>
              <p data-testid="tenant-mode">{result.env.tenantMode}</p>
            </article>
            <article className="card">
              <strong>Release Version</strong>
              <p data-testid="release-version">{result.env.releaseVersion}</p>
            </article>
          </div>
        </section>
      ) : (
        <section className="panel" role="alert">
          <span className="badge badge-error">Runtime Config Tidak Valid</span>
          <p>{result.error}</p>
        </section>
      )}
    </main>
  );
}
