// File: src/harness-contract.ts
export function isStableHarnessSelector(selector: string): boolean {
  const trimmed = selector.trim();
  if (trimmed.includes('.mdc-') || trimmed.includes('.mat-')) {
    return false;
  }
  return (
    trimmed.startsWith('[data-testid=') ||
    trimmed.startsWith('[role=') ||
    trimmed.startsWith('fc-')
  );
}
