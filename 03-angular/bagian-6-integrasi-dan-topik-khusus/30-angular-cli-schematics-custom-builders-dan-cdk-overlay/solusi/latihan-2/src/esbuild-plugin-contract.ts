// File: src/esbuild-plugin-contract.ts
export interface EsbuildPluginLike {
  readonly name: string;
  readonly setup: unknown;
}

export function validateEsbuildPluginContract(plugin: EsbuildPluginLike): boolean {
  return (
    /^[a-z0-9-]+$/.test(plugin.name) && typeof plugin.setup === 'function'
  );
}
