// File: src/app.tsx
import { useMemo, useState } from 'react';
import {
  OpenFeatureEvaluator,
  type EvaluationContext,
  type TenantPlan,
} from './flags/openfeature-client.ts';
import { evaluateSupplyChainGate, type AdvisoryItem, type SbomComponent } from './security/supply-chain.ts';

const TENANT_PROFILES: Record<string, TenantPlan> = {
  'klinik-sehat': 'enterprise',
  'rs-sentosa': 'pro',
  'apotek-jaya': 'free',
};

const BASE_SBOM: readonly SbomComponent[] = [
  { name: 'react', version: '19.3.1', license: 'MIT', purl: 'pkg:npm/react@19.3.1' },
  { name: 'react-dom', version: '19.3.1', license: 'MIT', purl: 'pkg:npm/react-dom@19.3.1' },
  { name: 'vite', version: '8.4.2', license: 'MIT', purl: 'pkg:npm/vite@8.4.2' },
];

export function App() {
  const [tenantSlug, setTenantSlug] = useState<string>('klinik-sehat');
  const [killSwitch, setKillSwitch] = useState<boolean>(false);
  const [rolloutPct, setRolloutPct] = useState<number>(50);
  const [simulateCriticalCve, setSimulateCriticalCve] = useState<boolean>(false);

  const context: EvaluationContext = {
    targetingKey: tenantSlug,
    tenantPlan: TENANT_PROFILES[tenantSlug] ?? 'free',
    appEnv: 'production',
  };

  const evaluator = useMemo(
    () =>
      new OpenFeatureEvaluator({
        checkoutMaintenanceKillSwitch: killSwitch,
        queueBoardRolloutPct: rolloutPct,
        enablePrioritySlaForEnterprise: true,
      }),
    [killSwitch, rolloutPct],
  );

  const rolloutEval = evaluator.evaluateQueueBoardRollout(context);
  const slaEval = evaluator.evaluateBoolean('enablePrioritySlaForEnterprise', false, context);

  const advisories: readonly AdvisoryItem[] = simulateCriticalCve
    ? [{ id: 'GHSA-demo-9999', pkg: 'legacy-parser', severity: 'critical', fixedIn: '2.0.1' }]
    : [];

  const gate = evaluateSupplyChainGate({
    frozenLockfileUsed: true,
    advisories,
    sbom: BASE_SBOM,
  });

  return (
    <main className="shell">
      <section className="panel">
        <span className="badge">AntreRapi · OpenFeature &amp; Supply Chain</span>
        <h1>CI/CD, Supply Chain Security &amp; Feature Flags</h1>

        <div className="row">
          <label htmlFor="tenant-select">Tenant Aktif:</label>
          <select
            id="tenant-select"
            value={tenantSlug}
            onChange={(e) => setTenantSlug(e.target.value)}
          >
            <option value="klinik-sehat">klinik-sehat (enterprise)</option>
            <option value="rs-sentosa">rs-sentosa (pro)</option>
            <option value="apotek-jaya">apotek-jaya (free)</option>
          </select>

          <button
            type="button"
            className={killSwitch ? 'danger' : ''}
            onClick={() => setKillSwitch((prev) => !prev)}
          >
            {killSwitch ? 'Matikan Kill Switch' : 'Aktifkan Kill Switch'}
          </button>

          <button
            type="button"
            onClick={() => setRolloutPct((prev) => (prev === 50 ? 100 : 50))}
          >
            Rollout Board v2: {rolloutPct}%
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Evaluasi OpenFeature</h2>
        <div className="grid">
          <article className="card">
            <strong>Queue Board v2 Rollout</strong>
            <p data-testid="rollout-status">
              {rolloutEval.value ? 'AKTIF' : 'NONAKTIF'} ({rolloutEval.variant} · {rolloutEval.reason})
            </p>
          </article>
          <article className="card">
            <strong>Priority SLA Enterprise</strong>
            <p data-testid="sla-status">
              {slaEval.value ? 'AKTIF' : 'NONAKTIF'} ({slaEval.reason})
            </p>
          </article>
        </div>
      </section>

      <section className="panel">
        <div className="row">
          <h2>Supply Chain &amp; SBOM Gate</h2>
          <button type="button" onClick={() => setSimulateCriticalCve((v) => !v)}>
            {simulateCriticalCve ? 'Hapus Simulasi CVE' : 'Simulasikan Critical CVE'}
          </button>
        </div>
        <p data-testid="gate-status">
          Status Gate: {gate.passed ? 'LOLOS' : 'DIBLOKIR'} · Komponen SBOM: {gate.totalComponents}
        </p>
        {!gate.passed && (
          <ul role="alert">
            {gate.blockers.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
