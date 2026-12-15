// File: src/legacy-error-mapper.ts
export function mapLegacyErrorStatusToAppRouterFile(
  statusCode: number,
  isRootLayoutFailure = false,
): 'not-found.tsx' | 'error.tsx' | 'global-error.tsx' {
  if (statusCode === 404) return 'not-found.tsx';
  return isRootLayoutFailure ? 'global-error.tsx' : 'error.tsx';
}
