// File: src/xsrf-check.ts
export function validateXsrfDoubleSubmit(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  cookieToken: string | undefined,
  headerToken: string | undefined
): boolean {
  if (method === 'GET') return true;
  if (!cookieToken || !headerToken) return false;
  return cookieToken.length >= 16 && cookieToken === headerToken;
}
