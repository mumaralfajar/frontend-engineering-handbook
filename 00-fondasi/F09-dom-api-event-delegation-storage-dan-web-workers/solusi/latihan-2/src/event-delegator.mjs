// File: src/event-delegator.mjs
export function simulateDelegation({ chainFromRoot, captureSet = new Set(), bubbleSet = new Set(), stopOnId = null }) {
  if (!Array.isArray(chainFromRoot) || chainFromRoot.length === 0) {
    throw new RangeError('chainFromRoot wajib berisi minimal node target.');
  }

  const log = [];
  let stopped = false;

  for (let i = 0; i < chainFromRoot.length - 1; i += 1) {
    const node = chainFromRoot[i];
    if (captureSet.has(node.id)) {
      log.push(`capture:${node.id}`);
      if (node.id === stopOnId) {
        stopped = true;
        break;
      }
    }
  }

  let matchedAction = null;
  if (!stopped) {
    const target = chainFromRoot[chainFromRoot.length - 1];
    if (captureSet.has(target.id)) log.push(`target-capture:${target.id}`);
    if (bubbleSet.has(target.id)) log.push(`target-bubble:${target.id}`);
    if (target.action) {
      matchedAction = { nodeId: target.id, action: target.action };
    }
    if (target.id === stopOnId) stopped = true;

    for (let i = chainFromRoot.length - 2; i >= 0 && !stopped; i -= 1) {
      const node = chainFromRoot[i];
      if (!matchedAction && node.action) {
        matchedAction = { nodeId: node.id, action: node.action };
      }
      if (bubbleSet.has(node.id)) {
        log.push(`bubble:${node.id}`);
        if (node.id === stopOnId) {
          stopped = true;
          break;
        }
      }
    }
  }

  return { log, matchedAction, stopped };
}
