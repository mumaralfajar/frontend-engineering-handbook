// File: test/cicd-flags.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../src/app.tsx';
import { OpenFeatureEvaluator, hashToBucket } from '../src/flags/openfeature-client.ts';
import { evaluateSupplyChainGate } from '../src/security/supply-chain.ts';

afterEach(() => {
  cleanup();
});

describe('Modul 23 — CI/CD, Supply Chain & Feature Flags', () => {
  it('menghitung bucket rollout deterministik dan memprioritaskan kill switch', () => {
    const bucketA = hashToBucket('klinik-sehat:queueBoardRolloutPct');
    const bucketB = hashToBucket('klinik-sehat:queueBoardRolloutPct');
    expect(bucketA).toBe(bucketB);

    const evaluator = new OpenFeatureEvaluator({
      checkoutMaintenanceKillSwitch: true,
      queueBoardRolloutPct: 100,
      enablePrioritySlaForEnterprise: true,
    });

    const rollout = evaluator.evaluateQueueBoardRollout({
      targetingKey: 'klinik-sehat',
      tenantPlan: 'enterprise',
      appEnv: 'production',
    });
    expect(rollout.value).toBe(false);
    expect(rollout.reason).toBe('KILL_SWITCH');
  });

  it('memblokir release gate jika lockfile tidak frozen atau ada CVE critical', () => {
    const gate = evaluateSupplyChainGate({
      frozenLockfileUsed: false,
      advisories: [{ id: 'GHSA-1', pkg: 'demo', severity: 'critical', fixedIn: '1.2.3' }],
      sbom: [],
    });

    expect(gate.passed).toBe(false);
    expect(gate.blockers.length).toBe(3);
  });

  it('memperbarui evaluasi flag dan gate CVE pada komponen UI', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByTestId('sla-status').textContent).toContain('TARGETING_MATCH');
    await user.click(screen.getByRole('button', { name: /aktifkan kill switch/i }));
    expect(screen.getByTestId('rollout-status').textContent).toContain('KILL_SWITCH');

    await user.click(screen.getByRole('button', { name: /simulasikan critical cve/i }));
    expect(screen.getByTestId('gate-status').textContent).toContain('DIBLOKIR');
    expect(screen.getByRole('alert').textContent).toContain('GHSA-demo-9999');
  });
});
