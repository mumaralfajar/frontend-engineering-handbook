// File: src/draft-guard.ts

export function confirmLeaveWithDraft(
  hasDraft: boolean,
  confirmFn: () => boolean
): boolean {
  if (!hasDraft) return true;
  return confirmFn();
}
