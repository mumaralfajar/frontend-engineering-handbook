// File: src/cycle-detector.ts
export function detectImportCycles(graph: Record<string, readonly string[]>): string[] | null {
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const stack: string[] = [];

  function walk(node: string): string[] | null {
    visiting.add(node);
    stack.push(node);
    for (const dep of graph[node] ?? []) {
      if (visiting.has(dep)) {
        return [...stack.slice(stack.indexOf(dep)), dep];
      }
      if (!visited.has(dep)) {
        const res = walk(dep);
        if (res) return res;
      }
    }
    stack.pop();
    visiting.delete(node);
    visited.add(node);
    return null;
  }

  for (const key of Object.keys(graph)) {
    if (!visited.has(key)) {
      const found = walk(key);
      if (found) return found;
    }
  }
  return null;
}
