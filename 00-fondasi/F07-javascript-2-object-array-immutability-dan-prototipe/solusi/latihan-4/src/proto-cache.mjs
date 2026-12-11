// File: src/proto-cache.mjs
export function tracePrototypeNames(instance) {
  if (instance === null || (typeof instance !== 'object' && typeof instance !== 'function')) {
    return [];
  }
  const names = [];
  let cursor = Object.getPrototypeOf(instance);
  while (cursor !== null) {
    names.push(cursor.constructor?.name ?? 'Anonymous');
    cursor = Object.getPrototypeOf(cursor);
  }
  return names;
}

export function createEntityMemoCache() {
  const cache = new WeakMap();
  return {
    remember(entity, computeFn) {
      if (!entity || (typeof entity !== 'object' && typeof entity !== 'function')) {
        throw new TypeError('WeakMap key harus object.');
      }
      if (!cache.has(entity)) {
        cache.set(entity, computeFn(entity));
      }
      return cache.get(entity);
    },
    has(entity) {
      return Boolean(entity && (typeof entity === 'object' || typeof entity === 'function') && cache.has(entity));
    },
  };
}
