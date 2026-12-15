// File: src/turbo-dag.ts
export function sortTurboBuildOrder(graph: Record<string, readonly string[]>): string[] {
  const visited = new Set<string>();
  const order: string[] = [];

  function visit(node: string) {
    if (visited.has(node)) return;
    visited.add(node);
    for (const dep of graph[node] ?? []) visit(dep);
    order.push(node);
  }

  Object.keys(graph).forEach(visit);
  return order;
}
