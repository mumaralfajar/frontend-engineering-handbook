// File: src/boundary-classifier.ts
export interface ComponentUsage {
  readonly usesSecretEnv: boolean;
  readonly usesBrowserEventsOrState: boolean;
}

export function classifyComponentBoundary(usage: ComponentUsage): 'server' | 'client' | 'invalid' {
  if (usage.usesSecretEnv && usage.usesBrowserEventsOrState) {
    return 'invalid';
  }
  return usage.usesBrowserEventsOrState ? 'client' : 'server';
}
