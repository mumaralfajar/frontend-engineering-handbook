// File: src/prototype-weakmap.mjs
export function getPrototypeChain(obj) {
  if (obj === null || (typeof obj !== 'object' && typeof obj !== 'function')) {
    return [];
  }
  const chain = [];
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    chain.push(proto.constructor?.name || 'AnonymousPrototype');
    proto = Object.getPrototypeOf(proto);
  }
  return chain;
}

export function createObjectMetadataCache(computeFn) {
  const store = new WeakMap();
  return {
    getOrCompute(target) {
      if (target === null || (typeof target !== 'object' && typeof target !== 'function')) {
        throw new TypeError('Kunci WeakMap wajib berupa objek atau fungsi, bukan primitif.');
      }
      if (store.has(target)) {
        return { value: store.get(target), fromCache: true };
      }
      const computed = computeFn(target);
      store.set(target, computed);
      return { value: computed, fromCache: false };
    },
  };
}
