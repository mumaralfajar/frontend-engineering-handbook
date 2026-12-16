// File: src/cdn-policy.ts
export function resolveCdnCachePolicy(
  resourceKind: 'hashed-bundle' | 'app-shell' | 'pii-api'
): string {
  switch (resourceKind) {
    case 'hashed-bundle':
      return 'public, max-age=31536000, immutable';
    case 'app-shell':
      return 'no-cache, must-revalidate';
    case 'pii-api':
      return 'private, no-store';
  }
}
