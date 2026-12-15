// File: src/auth/pkce.ts
function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function generateCodeVerifier(byteLength = 32): string {
  const safeLength = Math.max(32, Math.min(96, Math.floor(byteLength)));
  const randomBytes = new Uint8Array(safeLength);
  crypto.getRandomValues(randomBytes);
  return toBase64Url(randomBytes);
}

export async function deriveCodeChallengeS256(codeVerifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(codeVerifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function buildKeycloakAuthorizeUrl({
  issuerUrl,
  clientId,
  redirectUri,
  codeChallenge,
  state,
  scope = 'openid profile email',
}: {
  issuerUrl: string;
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  state: string;
  scope?: string;
}): string {
  const base = issuerUrl.replace(/\/+$/g, '');
  const url = new URL(`${base}/protocol/openid-connect/auth`);
  url.searchParams.set('client_id', clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', scope);
  url.searchParams.set('state', state);
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}
