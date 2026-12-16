// File: playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://127.0.0.1:4200',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'pnpm ng serve --port 4200',
    url: 'http://127.0.0.1:4200',
    reuseExistingServer: true,
  },
});
