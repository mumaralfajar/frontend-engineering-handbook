// File: src/secret-scanner.ts

const PATTERNS = [
  /sk_live_[A-Za-z0-9]{10,}/,
  /DATABASE_URL=/,
  /-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/,
];

export function hasSecretLeak(bundleChunk: string): boolean {
  return PATTERNS.some((pattern) => pattern.test(bundleChunk));
}
