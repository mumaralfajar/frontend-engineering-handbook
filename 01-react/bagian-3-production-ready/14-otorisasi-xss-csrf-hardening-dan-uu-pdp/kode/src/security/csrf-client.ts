// File: src/security/csrf-client.ts
export function readCookieValue(cookieHeader: string, name: string): string | null {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) {
      try {
        return decodeURIComponent(rest.join('='));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function createCsrfHeaders(
  cookieHeader: string,
  cookieName = 'XSRF-TOKEN',
): Record<string, string> {
  const token = readCookieValue(cookieHeader, cookieName)?.trim();
  if (!token) {
    throw new Error('Token CSRF tidak ditemukan pada cookie sesi.');
  }
  return {
    'Content-Type': 'application/json',
    'X-CSRF-Token': token,
  };
}
