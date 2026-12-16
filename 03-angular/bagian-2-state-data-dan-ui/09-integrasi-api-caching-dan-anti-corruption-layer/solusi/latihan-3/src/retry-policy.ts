// File: src/retry-policy.ts
export function shouldRetryHttpStatus(
  method: 'GET' | 'POST' | 'PUT',
  status: number,
  attempt: number,
  maxAttempts = 2
): boolean {
  if (attempt >= maxAttempts) return false;
  if (method === 'POST') return false;
  return status === 429 || status === 503;
}
