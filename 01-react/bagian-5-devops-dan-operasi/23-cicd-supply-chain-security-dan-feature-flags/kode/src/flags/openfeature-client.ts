// File: src/flags/openfeature-client.ts
export type TenantPlan = 'free' | 'pro' | 'enterprise';

export interface EvaluationContext {
  readonly targetingKey: string;
  readonly tenantPlan: TenantPlan;
  readonly appEnv: 'development' | 'staging' | 'production';
}

export interface FlagEvaluationDetails<T> {
  readonly flagKey: string;
  readonly value: T;
  readonly variant: string;
  readonly reason: 'TARGETING_MATCH' | 'SPLIT' | 'DEFAULT' | 'KILL_SWITCH';
}

export interface FeatureFlagConfig {
  readonly checkoutMaintenanceKillSwitch: boolean;
  readonly queueBoardRolloutPct: number;
  readonly enablePrioritySlaForEnterprise: boolean;
}

export function hashToBucket(key: string): number {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export class OpenFeatureEvaluator {
  private config: FeatureFlagConfig;

  constructor(initialConfig: FeatureFlagConfig) {
    this.config = { ...initialConfig };
  }

  updateConfig(patch: Partial<FeatureFlagConfig>): void {
    this.config = { ...this.config, ...patch };
  }

  evaluateBoolean(
    flagKey: keyof FeatureFlagConfig,
    defaultValue: boolean,
    context: EvaluationContext,
  ): FlagEvaluationDetails<boolean> {
    if (flagKey === 'checkoutMaintenanceKillSwitch') {
      return {
        flagKey,
        value: this.config.checkoutMaintenanceKillSwitch,
        variant: this.config.checkoutMaintenanceKillSwitch ? 'maintenance-on' : 'normal',
        reason: this.config.checkoutMaintenanceKillSwitch ? 'KILL_SWITCH' : 'DEFAULT',
      };
    }

    if (flagKey === 'enablePrioritySlaForEnterprise') {
      if (context.tenantPlan === 'enterprise' && this.config.enablePrioritySlaForEnterprise) {
        return {
          flagKey,
          value: true,
          variant: 'enterprise-sla',
          reason: 'TARGETING_MATCH',
        };
      }
      return {
        flagKey,
        value: defaultValue,
        variant: 'standard',
        reason: 'DEFAULT',
      };
    }

    return {
      flagKey,
      value: defaultValue,
      variant: 'default',
      reason: 'DEFAULT',
    };
  }

  evaluateQueueBoardRollout(context: EvaluationContext): FlagEvaluationDetails<boolean> {
    if (this.config.checkoutMaintenanceKillSwitch) {
      return {
        flagKey: 'queueBoardRolloutPct',
        value: false,
        variant: 'kill-switch-off',
        reason: 'KILL_SWITCH',
      };
    }

    const bucket = hashToBucket(`${context.targetingKey}:queueBoardRolloutPct`);
    const enabled = bucket < this.config.queueBoardRolloutPct;
    return {
      flagKey: 'queueBoardRolloutPct',
      value: enabled,
      variant: enabled ? 'new-board-v2' : 'legacy-board-v1',
      reason: 'SPLIT',
    };
  }
}
