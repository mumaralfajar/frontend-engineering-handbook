// File: src/csp-auditor.ts
export interface CspAuditResult {
  readonly compliant: boolean;
  readonly violations: readonly string[];
}

export function auditCspHeader(headerValue: string): CspAuditResult {
  const directives = new Map<string, string[]>();
  for (const segment of headerValue.split(';')) {
    const trimmed = segment.trim();
    if (trimmed.length === 0) continue;
    const tokens = trimmed.split(/\s+/);
    const name = tokens[0]?.toLowerCase();
    if (name === undefined || name.length === 0) continue;
    directives.set(name, tokens.slice(1));
  }

  const violations: string[] = [];
  const scriptSrc = directives.get('script-src') ?? directives.get('default-src') ?? [];

  if (scriptSrc.length === 0) {
    violations.push('script-src atau default-src tidak didefinisikan.');
  }
  if (scriptSrc.includes("'unsafe-inline'")) {
    violations.push("script-src melarang 'unsafe-inline'.");
  }
  if (scriptSrc.includes("'unsafe-eval'")) {
    violations.push("script-src melarang 'unsafe-eval'.");
  }
  if (scriptSrc.includes('*')) {
    violations.push('script-src melarang wildcard *.');
  }

  const objectSrc = directives.get('object-src') ?? [];
  if (!objectSrc.includes("'none'")) {
    violations.push("object-src wajib disetel ke 'none'.");
  }

  const frameAncestors = directives.get('frame-ancestors') ?? [];
  if (!frameAncestors.includes("'none'") && !frameAncestors.includes("'self'")) {
    violations.push("frame-ancestors wajib disetel ke 'none' atau 'self'.");
  }

  return {
    compliant: violations.length === 0,
    violations,
  };
}
