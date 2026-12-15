// File: test/ci-gates.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app.tsx';
import {
  buildPlaywrightStorageState,
  evaluateA11yGate,
  evaluateBundleBudget,
} from '../src/domain/ci-gates.ts';

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

describe('Modul 16 · E2E Gates, StorageState & Bundle Budget', () => {
  it('mengevaluasi anggaran ukuran bundle gzip CI', () => {
    expect(
      evaluateBundleBudget([{ file: 'index.js', gzipBytes: 68 * 1024 }], 95 * 1024).passed,
    ).toBe(true);

    const over = evaluateBundleBudget([{ file: 'heavy.js', gzipBytes: 140 * 1024 }], 95 * 1024);
    expect(over.passed).toBe(false);
    expect(over.oversizedAssets[0]?.file).toBe('heavy.js');
  });

  it('membangun Playwright storageState dan memblokir pelanggaran a11y critical/serious', () => {
    const state = buildPlaywrightStorageState({
      origin: 'http://127.0.0.1:4173',
      tenantSlug: 'salon-melati.antrerapi.test',
      role: 'OWNER',
    });
    expect(state.cookies[0]?.name).toBe('antrerapi_bff_session');
    expect(state.cookies[0]?.httpOnly).toBe(true);
    expect(state.origins[0]?.localStorage[0]?.name).toBe('antrerapi-e2e-prefs');

    const gate = evaluateA11yGate([
      { id: 'color-contrast', impact: 'serious' },
      { id: 'region', impact: 'moderate' },
    ]);
    expect(gate.passed).toBe(false);
    expect(gate.blockingIds).toEqual(['color-contrast']);
  });

  it('menjalankan alur check-in UI yang ditargetkan oleh Page Object Model E2E', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Check-in AR-101' }));
    expect(screen.getByTestId('e2e-status-AR-101').textContent).toBe('CHECKIN');
    expect(screen.getByRole('status').textContent).toContain('AR-101 berhasil check-in');
  });
});
