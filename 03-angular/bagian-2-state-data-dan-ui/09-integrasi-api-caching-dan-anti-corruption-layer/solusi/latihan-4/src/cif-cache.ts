// File: src/cif-cache.ts
export const fincoreKeys = {
  cifDetail: (cif: string) => `fincore:cif:${cif.trim().toUpperCase()}`,
};

export function createCifCache<T>() {
  const map = new Map<string, T>();
  return {
    get: (cif: string): T | undefined => map.get(fincoreKeys.cifDetail(cif)),
    set: (cif: string, value: T): void => {
      map.set(fincoreKeys.cifDetail(cif), value);
    },
    invalidate: (cif: string): boolean =>
      map.delete(fincoreKeys.cifDetail(cif)),
  };
}
