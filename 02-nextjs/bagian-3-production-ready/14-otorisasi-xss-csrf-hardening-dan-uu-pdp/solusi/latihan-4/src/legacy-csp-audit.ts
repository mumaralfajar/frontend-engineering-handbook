// File: src/legacy-csp-audit.ts
export function auditStaticCspHeader(cspHeader: string): string[] {
  const issues: string[] = [];
  if (cspHeader.includes("'unsafe-inline'")) {
    issues.push("Hapus 'unsafe-inline' dengan cryptographic nonce di src/proxy.ts.");
  }
  if (cspHeader.includes("'unsafe-eval'")) {
    issues.push("Hapus 'unsafe-eval' dari kebijakan script-src.");
  }
  return issues;
}
