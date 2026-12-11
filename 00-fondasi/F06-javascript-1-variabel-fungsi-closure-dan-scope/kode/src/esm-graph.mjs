// File: src/esm-graph.mjs
export function detectCircularDependencies(graph) {
  const state = new Map();
  const stack = [];
  const cycles = [];

  function dfs(node) {
    state.set(node, 'visiting');
    stack.push(node);

    const deps = graph[node] ?? [];
    for (const dep of deps) {
      const depState = state.get(dep);
      if (depState === 'visiting') {
        const startIdx = stack.indexOf(dep);
        cycles.push([...stack.slice(startIdx), dep]);
      } else if (!depState) {
        dfs(dep);
      }
    }

    stack.pop();
    state.set(node, 'visited');
  }

  for (const modName of Object.keys(graph)) {
    if (!state.get(modName)) {
      dfs(modName);
    }
  }

  return {
    hasCycle: cycles.length > 0,
    cycles,
  };
}
