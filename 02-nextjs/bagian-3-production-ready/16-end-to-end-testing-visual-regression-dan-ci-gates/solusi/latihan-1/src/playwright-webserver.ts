// File: src/playwright-webserver.ts
export function buildProductionWebServerConfig(isCi: boolean, port = 3000) {
  return {
    command: `pnpm run build && pnpm run start -- --hostname 127.0.0.1 --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: !isCi,
  };
}
