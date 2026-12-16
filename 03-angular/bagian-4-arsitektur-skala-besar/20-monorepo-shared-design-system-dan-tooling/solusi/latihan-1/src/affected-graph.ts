// File: src/affected-graph.ts
export function computeAffectedProjects(
  depsByProject: Record<string, readonly string[]>,
  changedLib: string
): string[] {
  const affected = new Set<string>([changedLib]);
  let added = true;
  while (added) {
    added = false;
    for (const [proj, deps] of Object.entries(depsByProject)) {
      if (!affected.has(proj) && deps.some((d) => affected.has(d))) {
        affected.add(proj);
        added = true;
      }
    }
  }
  return [...affected].sort();
}
