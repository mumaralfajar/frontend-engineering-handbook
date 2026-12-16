// File: src/rollout-bucket.ts
export function isInRolloutBucket(key: string, percentage: number): boolean {
  if (percentage <= 0) return false;
  if (percentage >= 100) return true;
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) % 100;
  }
  return hash < percentage;
}
