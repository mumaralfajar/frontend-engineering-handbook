// File: src/tailwind-source.ts
export function buildTailwindSourceDirectives(packagePaths: readonly string[]): string {
  return packagePaths.map((p) => `@source "${p}";`).join('\n');
}
