// File: src/ppr-slot.ts

export function classifyPprSlot(
  usesDynamicRequestApi: boolean,
  usesUseCache: boolean
): 'static-shell' | 'dynamic-suspense' {
  return usesDynamicRequestApi && !usesUseCache
    ? 'dynamic-suspense'
    : 'static-shell';
}
