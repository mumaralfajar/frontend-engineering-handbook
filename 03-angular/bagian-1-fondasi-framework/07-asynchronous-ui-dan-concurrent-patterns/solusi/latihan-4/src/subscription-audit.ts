// File: src/subscription-audit.ts

export function auditMemorySafeSubscription(source: string): boolean {
  if (!source.includes('.subscribe(')) return true;
  return (
    source.includes('takeUntilDestroyed') || source.includes('unsubscribe')
  );
}
