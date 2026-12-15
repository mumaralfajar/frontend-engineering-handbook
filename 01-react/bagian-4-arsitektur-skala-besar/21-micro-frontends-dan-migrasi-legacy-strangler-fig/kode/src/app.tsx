// File: src/app.tsx
import { useState } from 'react';
import { RemoteWidgetLoader } from './mfe/remote-widget-loader.tsx';
import { resolveStranglerTarget } from './mfe/strangler-router.ts';

function HealthyRemotePanel() {
  return <p>Remote Scheduler MFE aktif (React 19 singleton).</p>;
}

const STRANGLER_CONFIG = {
  modernPrefixes: ['/v2/bookings', '/v2/scheduler'],
  canaryTenants: ['salon-melati.antrerapi.test'],
};

export function App() {
  const [simulateOutage, setSimulateOutage] = useState(false);
  const routeTarget = resolveStranglerTarget({
    pathname: '/v2/bookings',
    tenantSlug: 'salon-melati.antrerapi.test',
    config: STRANGLER_CONFIG,
  });

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Host Shell · Modul 21 MFE &amp; Strangler Fig</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="mfe-remote-heading">
          <h2 id="mfe-remote-heading">1. Module Federation 2.0 Host-Remote</h2>
          <p>Target Strangler Fig `/v2/bookings`: <strong>{routeTarget}</strong></p>
          <button type="button" onClick={() => setSimulateOutage(true)}>
            Simulasikan Remote Mati
          </button>
          <div style={{ marginTop: '0.75rem' }}>
            <RemoteWidgetLoader
              remoteName="scheduler"
              loadComponent={async () => {
                if (simulateOutage) {
                  throw new Error('remoteEntry.js timeout');
                }
                return { default: HealthyRemotePanel };
              }}
              onReset={() => setSimulateOutage(false)}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
