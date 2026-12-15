// File: src/app.tsx
import { useState } from 'react';
import { WidgetErrorBoundary } from './components/widget-error-boundary.tsx';
import type { TelemetryErrorEvent } from './observability/error-reporter.ts';

function QueueMonitorWidget({ shouldCrash }: { shouldCrash: boolean }) {
  if (shouldCrash) {
    throw new Error('Data antrean gagal di-parse oleh widget.');
  }
  return <p>Antrean aktif: 4 pelanggan menunggu di Salon Melati.</p>;
}

function RevenueSummaryWidget() {
  return <p>Ringkasan omzet hari ini tetap aktif: Rp 2.450.000.</p>;
}

export function App() {
  const [crashQueue, setCrashQueue] = useState(false);
  const [reports, setReports] = useState<readonly TelemetryErrorEvent[]>([]);
  const tenantSlug = 'salon-melati.antrerapi.test';

  return (
    <div className="app-shell">
      <header>
        <h1>AntreRapi Console · Modul 17 Error Handling &amp; Observability</h1>
      </header>
      <main className="app-shell">
        <section className="panel" aria-labelledby="queue-widget-heading">
          <h2 id="queue-widget-heading">Widget Antrean Terisolasi</h2>
          <div className="toolbar" style={{ marginBottom: '0.75rem' }}>
            <button type="button" onClick={() => setCrashQueue(true)}>
              Simulasikan Error Widget Antrean
            </button>
          </div>
          <WidgetErrorBoundary
            widgetName="Antrean"
            tenantSlug={tenantSlug}
            onReport={(evt) => setReports((prev) => [...prev, evt])}
            onReset={() => setCrashQueue(false)}
          >
            <QueueMonitorWidget shouldCrash={crashQueue} />
          </WidgetErrorBoundary>
        </section>

        <section className="panel" aria-labelledby="revenue-widget-heading">
          <h2 id="revenue-widget-heading">Widget Ringkasan Omzet</h2>
          <WidgetErrorBoundary widgetName="Omzet" tenantSlug={tenantSlug}>
            <RevenueSummaryWidget />
          </WidgetErrorBoundary>
        </section>

        <section className="panel" aria-labelledby="telemetry-heading">
          <h2 id="telemetry-heading">Log Telemetry Tersensor ({reports.length})</h2>
          <ul>
            {reports.map((rep, idx) => (
              <li key={`${rep.timestampIso}-${idx}`}>
                [{rep.source}] {rep.widgetName ?? 'global'}: {rep.message}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
