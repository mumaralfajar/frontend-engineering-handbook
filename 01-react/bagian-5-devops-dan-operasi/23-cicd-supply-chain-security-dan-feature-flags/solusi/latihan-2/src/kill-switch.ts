// File: src/kill-switch.ts
export interface FlagProvider {
  getBoolean(flagKey: string): Promise<boolean>;
}

export async function evaluateWithKillSwitch(params: {
  provider: FlagProvider;
  killSwitchKey: string;
  featureKey: string;
  safeDefault: boolean;
}): Promise<{ enabled: boolean; reason: 'KILL_SWITCH' | 'PROVIDER' | 'FALLBACK_ERROR' }> {
  try {
    const killed = await params.provider.getBoolean(params.killSwitchKey);
    if (killed) {
      return { enabled: false, reason: 'KILL_SWITCH' };
    }
    const enabled = await params.provider.getBoolean(params.featureKey);
    return { enabled, reason: 'PROVIDER' };
  } catch {
    return { enabled: params.safeDefault, reason: 'FALLBACK_ERROR' };
  }
}
