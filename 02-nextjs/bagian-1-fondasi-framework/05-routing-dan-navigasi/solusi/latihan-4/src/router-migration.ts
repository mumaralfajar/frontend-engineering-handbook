// File: src/router-migration.ts
export function mapPagesRouterImportToAppRouter(importSource: string): string {
  if (importSource === 'next/router') {
    return 'next/navigation';
  }
  return importSource;
}
