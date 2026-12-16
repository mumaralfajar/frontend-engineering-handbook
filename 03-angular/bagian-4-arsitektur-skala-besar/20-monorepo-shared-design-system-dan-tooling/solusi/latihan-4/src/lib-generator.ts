// File: src/lib-generator.ts
export function generateLibProjectJson(
  scope: string,
  type: 'feature' | 'data-access' | 'ui' | 'util',
  name: string
) {
  return {
    name: `${scope}-${name}`,
    projectType: 'library' as const,
    sourceRoot: `libs/${scope}/${name}/src`,
    tags: [`scope:${scope}`, `type:${type}`],
  };
}
