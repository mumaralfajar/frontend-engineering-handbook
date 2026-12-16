// File: src/docker-audit.ts
export function auditDockerfileSecurity(dockerfileContent: string): boolean {
  const hasMultiStage =
    (dockerfileContent.match(/^FROM\s+/gm) ?? []).length >= 2;
  const hasNonRootUser = /^USER\s+(?!root\b|0\b)\S+/m.test(dockerfileContent);
  const hasInsecureChmod = /chmod\s+777/.test(dockerfileContent);
  return hasMultiStage && hasNonRootUser && !hasInsecureChmod;
}
