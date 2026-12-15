// File: src/flag-bridge.ts
export interface FlagBridgeContext {
  readonly appEnv: 'development' | 'staging' | 'production';
  readonly tenantSlug: string;
}

export function resolveLegacyToggle(params: {
  flagKey: string;
  context: FlagBridgeContext;
  openFeatureOverrides: Readonly<Record<string, boolean>>;
}): boolean {
  const override = params.openFeatureOverrides[params.flagKey];
  if (override !== undefined) {
    return override;
  }
  return params.context.appEnv !== 'production';
}
