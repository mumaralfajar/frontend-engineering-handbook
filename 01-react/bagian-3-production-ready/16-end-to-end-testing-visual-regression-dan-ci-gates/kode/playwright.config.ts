// File: playwright.config.ts
import { defineConfig } from '@playwright/test';

const isCi = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.['CI'],
);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !isCi,
  },
});
