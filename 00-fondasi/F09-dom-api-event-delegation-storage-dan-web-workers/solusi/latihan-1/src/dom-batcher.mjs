// File: src/dom-batcher.mjs
export function countForcedLayouts(ops) {
  let dirty = false;
  let forcedCount = 0;
  for (const op of ops) {
    if (op.type === 'write') {
      dirty = true;
    } else if (op.type === 'read' && dirty) {
      forcedCount += 1;
      dirty = false;
    }
  }
  return forcedCount;
}

export function scheduleReadsBeforeWrites(ops) {
  const reads = ops.filter((o) => o.type === 'read');
  const writes = ops.filter((o) => o.type === 'write');
  return [...reads, ...writes];
}
