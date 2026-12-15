// File: src/lib/supply-chain-audit.ts

export interface SbomComponent {
  name: string;
  version: string;
  purl: string;
}

export interface MinimalSbom {
  bomFormat: 'CycloneDX-minimal';
  specVersion: '1.5';
  components: SbomComponent[];
}

const SECRET_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'Stripe Live Secret', regex: /sk_live_[A-Za-z0-9]{10,}/ },
  { label: 'Postgres URI', regex: /postgres(?:ql)?:\/\/[^/\s]+:[^@\s]+@/ },
  { label: 'PEM Private Key', regex: /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/ },
];

export function scanBundleTextForSecrets(content: string): string[] {
  const findings: string[] = [];
  for (const { label, regex } of SECRET_PATTERNS) {
    if (regex.test(content)) {
      findings.push(label);
    }
  }
  return findings;
}

export function buildMinimalSbom(
  dependencies: Record<string, string>
): MinimalSbom {
  const components: SbomComponent[] = Object.entries(dependencies)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, version]) => {
      if (version === 'latest' || version === '*') {
        throw new Error(`Versi dependensi harus tersemat, ditemukan ${name}@${version}`);
      }
      return {
        name,
        version,
        purl: `pkg:npm/${name.replace('@', '%40')}@${version}`,
      };
    });

  return {
    bomFormat: 'CycloneDX-minimal',
    specVersion: '1.5',
    components,
  };
}

export function checkRouteBundleBudget(
  routes: Array<{ route: string; totalKb: number }>,
  maxKb: number
): string[] {
  return routes
    .filter((entry) => entry.totalKb > maxKb)
    .map((entry) => `${entry.route} (${entry.totalKb} KB > ${maxKb} KB)`);
}
