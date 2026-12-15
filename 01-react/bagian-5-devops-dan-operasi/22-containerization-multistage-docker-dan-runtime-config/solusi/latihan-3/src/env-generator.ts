// File: src/env-generator.ts
const SECRET_KEY_RE = /(SECRET|TOKEN|PASSWORD|PRIVATE_KEY|API_KEY)/i;

export function generateSafeEnvJs(envMap: Record<string, string | undefined>): string {
  const safePayload: Record<string, string> = {};

  for (const [key, value] of Object.entries(envMap)) {
    if (!key.startsWith('ANTRERAPI_') || value === undefined) {
      continue;
    }
    if (SECRET_KEY_RE.test(key)) {
      throw new Error(`Dilarang mengekspos variabel sensitif '${key}' ke browser.`);
    }
    const camelKey = key
      .replace(/^ANTRERAPI_/, '')
      .toLowerCase()
      .replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());
    safePayload[camelKey] = value;
  }

  return `window.__ENV__ = Object.freeze(${JSON.stringify(safePayload)});\n`;
}
