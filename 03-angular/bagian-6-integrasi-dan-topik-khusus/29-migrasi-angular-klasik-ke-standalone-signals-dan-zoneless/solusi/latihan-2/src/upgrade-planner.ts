// File: src/upgrade-planner.ts
export function planUpgradePath(fromMajor: number, toMajor = 22): number[] {
  if (fromMajor >= toMajor) return [];
  const hops: number[] = [];
  for (let v = fromMajor + 1; v <= toMajor; v++) {
    hops.push(v);
  }
  return hops;
}
