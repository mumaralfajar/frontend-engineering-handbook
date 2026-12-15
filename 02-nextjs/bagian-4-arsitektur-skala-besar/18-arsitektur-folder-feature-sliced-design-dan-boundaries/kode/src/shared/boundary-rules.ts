// File: src/shared/boundary-rules.ts
export function checkBoundaryViolation(relPath: string, content: string): string[] {
  const normalized = relPath.replace(/\\/g, '/');
  const violations: string[] = [];
  const isClient = /^['"]use client['"]/m.test(content);

  if (normalized.startsWith('src/entities/') && /from\s+['"][^'"]*features\//.test(content)) {
    violations.push(`${normalized}: entities/ dilarang meng-import features/.`);
  }
  if (isClient && /from\s+['"][^'"]*server\/dal\//.test(content)) {
    violations.push(`${normalized}: file 'use client' dilarang meng-import server/dal/.`);
  }
  return violations;
}
