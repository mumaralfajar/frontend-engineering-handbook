// File: src/sw-update-policy.ts
export function shouldPromptReload(
  eventType: 'VERSION_DETECTED' | 'VERSION_READY' | 'VERSION_INSTALLATION_FAILED',
  hasUnsavedTransactionForm: boolean
): boolean {
  return eventType === 'VERSION_READY' && !hasUnsavedTransactionForm;
}
