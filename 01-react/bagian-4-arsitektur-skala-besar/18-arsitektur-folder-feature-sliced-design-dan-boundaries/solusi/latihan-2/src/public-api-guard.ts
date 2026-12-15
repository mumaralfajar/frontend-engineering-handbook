// File: src/public-api-guard.ts
export function validatePublicApiImport(importPath: string): boolean {
  const segments = importPath.replace(/\\/g, '/').split('/').filter(Boolean);
  if (segments.length < 2) {
    return false;
  }
  if (segments[0] === 'shared') {
    return true;
  }
  return segments.length === 2 || (segments.length === 3 && segments[2] === 'index.ts');
}
