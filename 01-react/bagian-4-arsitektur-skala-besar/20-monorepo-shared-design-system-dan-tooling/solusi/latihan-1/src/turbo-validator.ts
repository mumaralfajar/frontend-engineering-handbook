// File: src/turbo-validator.ts
export interface TurboTaskConfig {
  dependsOn?: readonly string[];
  outputs?: readonly string[];
}

export function validateTurboPipeline(tasks: Record<string, TurboTaskConfig>): boolean {
  const buildTask = tasks['build'];
  if (!buildTask) return false;
  const hasTopo = Boolean(buildTask.dependsOn?.includes('^build'));
  const hasDist = Boolean(buildTask.outputs?.some((o) => o.includes('dist')));
  return hasTopo && hasDist;
}
