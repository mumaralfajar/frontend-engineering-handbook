// File: test/playwright-webserver.test.ts
import { describe, expect, it } from 'vitest';
import { buildProductionWebServerConfig } from '../src/playwright-webserver';

describe('Latihan 1 — Playwright Production WebServer', () => {
  it('menonaktifkan reuseExistingServer di CI dan memakai next build && next start', () => {
    const ciCfg = buildProductionWebServerConfig(true, 3000);
    expect(ciCfg.reuseExistingServer).toBe(false);
    expect(ciCfg.command).toContain('pnpm run build');
    expect(ciCfg.command).toContain('pnpm run start');
  });
});
