// File: src/pkce.ts
import { createHash, randomBytes } from 'node:crypto';

export function generatePkceChallenge() {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge, method: 'S256' as const };
}
