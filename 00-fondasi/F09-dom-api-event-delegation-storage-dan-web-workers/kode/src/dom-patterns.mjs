// File: src/dom-patterns.mjs
export function detectLayoutThrashing(operations) {
  let hasUnflushedWrite = false;
  const thrashingPoints = [];

  operations.forEach((op, index) => {
    if (op.type === 'write') {
      hasUnflushedWrite = true;
    } else if (op.type === 'read' && hasUnflushedWrite) {
      thrashingPoints.push({ index, prop: op.prop });
      hasUnflushedWrite = false;
    }
  });

  return {
    hasThrashing: thrashingPoints.length > 0,
    thrashingCount: thrashingPoints.length,
    thrashingPoints,
  };
}

export function batchDomOperations(operations) {
  const reads = operations.filter((op) => op.type === 'read');
  const writes = operations.filter((op) => op.type === 'write');
  return [...reads, ...writes];
}

export function dispatchDelegatedEvent({
  pathFromRoot,
  captureListeners = {},
  bubbleListeners = {},
  stopPropagationOn = null,
  actionAttr = 'action',
}) {
  if (!Array.isArray(pathFromRoot) || pathFromRoot.length === 0) {
    throw new RangeError('pathFromRoot wajib berisi minimal elemen target.');
  }

  const trace = [];
  let propagationStopped = false;

  // Fase 1: Capture (root -> ... -> parent)
  for (let i = 0; i < pathFromRoot.length - 1; i += 1) {
    const node = pathFromRoot[i];
    if (captureListeners[node.id]) {
      trace.push(`capture:${node.id}`);
      if (stopPropagationOn === `capture:${node.id}`) {
        propagationStopped = true;
        break;
      }
    }
  }

  // Fase 2: Target
  const target = pathFromRoot[pathFromRoot.length - 1];
  let matchedDelegatedNode = null;
  if (!propagationStopped) {
    if (captureListeners[target.id]) trace.push(`target-capture:${target.id}`);
    if (bubbleListeners[target.id]) trace.push(`target-bubble:${target.id}`);
    if (target.dataset && target.dataset[actionAttr]) {
      matchedDelegatedNode = { id: target.id, action: target.dataset[actionAttr] };
    }
    if (stopPropagationOn === `target:${target.id}`) {
      propagationStopped = true;
    }
  }

  // Fase 3: Bubble (parent -> ... -> root) + nearest action attribute lookup (closest)
  for (let i = pathFromRoot.length - 2; i >= 0 && !propagationStopped; i -= 1) {
    const node = pathFromRoot[i];
    if (!matchedDelegatedNode && node.dataset && node.dataset[actionAttr]) {
      matchedDelegatedNode = { id: node.id, action: node.dataset[actionAttr] };
    }
    if (bubbleListeners[node.id]) {
      trace.push(`bubble:${node.id}`);
      if (stopPropagationOn === `bubble:${node.id}`) {
        propagationStopped = true;
        break;
      }
    }
  }

  return { trace, matchedDelegatedNode, propagationStopped };
}

const SENSITIVE_KEY_PATTERN = /(token|jwt|password|secret|pin|credential)/i;

function safeRemove(backend, key) {
  try {
    backend.removeItem(key);
  } catch {
    // Abaikan kegagalan pembersihan bila browser memblokir storage di mode privat ketat.
  }
}

export function createSafeStorageStore(
  backend,
  { namespace = 'app', schemaVersion = 1 } = {},
) {
  function scopedKey(key) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      throw new Error(`Ditolak menyimpan kunci sensitif "${key}" di Web Storage (gunakan cookie HttpOnly).`);
    }
    return `${namespace}:${key}`;
  }

  return {
    get(key, fallbackValue = null) {
      const fullKey = scopedKey(key);
      try {
        const raw = backend.getItem(fullKey);
        if (raw === null) return fallbackValue;
        const parsed = JSON.parse(raw);
        if (!parsed || parsed.v !== schemaVersion) {
          safeRemove(backend, fullKey);
          return fallbackValue;
        }
        return parsed.data;
      } catch {
        safeRemove(backend, fullKey);
        return fallbackValue;
      }
    },
    set(key, value) {
      const fullKey = scopedKey(key);
      try {
        backend.setItem(fullKey, JSON.stringify({ v: schemaVersion, data: value }));
        return { ok: true, errorCode: null };
      } catch (err) {
        return {
          ok: false,
          errorCode: err?.name === 'QuotaExceededError' ? 'QUOTA_EXCEEDED' : 'STORAGE_ERROR',
        };
      }
    },
  };
}
