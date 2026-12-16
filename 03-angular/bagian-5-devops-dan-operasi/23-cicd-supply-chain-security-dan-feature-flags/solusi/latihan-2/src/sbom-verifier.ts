// File: src/sbom-verifier.ts
export interface SbomComponent {
  readonly name: string;
  readonly version: string;
  readonly purl: string;
}

export function validateSbomComponents(
  components: readonly SbomComponent[]
): boolean {
  return (
    components.length > 0 &&
    components.every(
      (c) =>
        c.name.trim().length > 0 &&
        c.version.trim().length > 0 &&
        c.purl.startsWith('pkg:npm/')
    )
  );
}
