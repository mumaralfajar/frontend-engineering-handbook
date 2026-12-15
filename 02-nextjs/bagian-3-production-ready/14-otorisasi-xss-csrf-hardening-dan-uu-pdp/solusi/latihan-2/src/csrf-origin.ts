// File: src/csrf-origin.ts
export function verifyMutationOrigin(
  originHeader: string | null,
  secFetchSite: string | null,
  allowedHost: string,
): boolean {
  if (secFetchSite === 'cross-site') return false;
  if (!originHeader) return false;
  try {
    return new URL(originHeader).host === allowedHost;
  } catch {
    return false;
  }
}
