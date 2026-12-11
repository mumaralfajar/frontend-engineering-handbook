// File: src/cycle-detector.mjs
export function findImportCycles(adjacencyMap) {
  const color = new Map();
  const pathStack = [];
  const cycles = [];

  function visit(mod) {
    color.set(mod, 'visiting');
    pathStack.push(mod);

    for (const target of adjacencyMap[mod] ?? []) {
      const targetColor = color.get(target);
      if (targetColor === 'visiting') {
        const start = pathStack.indexOf(target);
        cycles.push([...pathStack.slice(start), target]);
      } else if (!targetColor) {
        visit(target);
      }
    }

    pathStack.pop();
    color.set(mod, 'visited');
  }

  for (const mod of Object.keys(adjacencyMap)) {
    if (!color.get(mod)) {
      visit(mod);
    }
  }

  return { hasCycles: cycles.length > 0, cycles };
}
