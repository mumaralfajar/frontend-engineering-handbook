// File: src/app/libs/shared/util/fincore-rules.util.ts
export const BR04_NIK_PATTERN = /\b\d{16}\b/;

export function containsSensitivePii(value: string): boolean {
  return BR04_NIK_PATTERN.test(value);
}

export function createIdempotencyKey(prefix: string): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${randomPart}`;
}
