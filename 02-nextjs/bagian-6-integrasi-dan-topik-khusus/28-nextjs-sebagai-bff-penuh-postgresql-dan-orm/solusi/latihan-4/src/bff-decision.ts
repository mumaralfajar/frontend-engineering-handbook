// File: src/bff-decision.ts

export function decideBffVsSeparateBackend(criteria: {
  hasNativeMobileApp: boolean;
  needsLongRunningWorkers: boolean;
  teamCount: number;
}): 'nextjs-bff' | 'separate-backend' {
  if (
    criteria.hasNativeMobileApp ||
    criteria.needsLongRunningWorkers ||
    criteria.teamCount > 2
  ) {
    return 'separate-backend';
  }
  return 'nextjs-bff';
}
