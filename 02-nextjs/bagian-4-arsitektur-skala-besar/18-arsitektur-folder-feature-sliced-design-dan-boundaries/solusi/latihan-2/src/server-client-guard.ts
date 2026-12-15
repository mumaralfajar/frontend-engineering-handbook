// File: src/server-client-guard.ts
export function hasClientToDalLeak(source: string): boolean {
  return /^['"]use client['"]/m.test(source) && /server\/dal/.test(source);
}
