// File: src/feature-schematic.ts
export function generateFeatureSchematicFiles(slug: string): string[] {
  const clean = slug.trim().toLowerCase();
  return [
    `src/app/features/${clean}/${clean}.component.ts`,
    `src/app/features/${clean}/${clean}.service.ts`,
    `src/app/features/${clean}/${clean}.component.spec.ts`,
  ];
}
