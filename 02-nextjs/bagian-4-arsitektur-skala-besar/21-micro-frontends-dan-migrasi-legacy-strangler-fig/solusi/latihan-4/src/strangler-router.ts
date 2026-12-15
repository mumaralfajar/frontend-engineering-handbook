// File: src/strangler-router.ts
export function routeWithStrangler(path: string, migrated: readonly string[]): 'app-router' | 'legacy' {
  return migrated.some((p) => path.startsWith(p)) ? 'app-router' : 'legacy';
}
