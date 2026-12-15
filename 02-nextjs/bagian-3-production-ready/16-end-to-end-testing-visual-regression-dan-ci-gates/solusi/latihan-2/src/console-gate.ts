// File: src/console-gate.ts
export function findHydrationOrConsoleFailures(logs: readonly string[]): readonly string[] {
  return logs.filter((msg) => /hydration|error|uncaught/i.test(msg));
}
