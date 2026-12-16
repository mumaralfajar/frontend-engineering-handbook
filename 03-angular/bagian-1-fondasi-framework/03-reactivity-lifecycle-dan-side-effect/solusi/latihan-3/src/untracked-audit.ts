// File: src/untracked-audit.ts
import { computed, type Signal, untracked } from '@angular/core';

export function buildAuditSnapshot(
  amount: Signal<number>,
  operator: Signal<string>
) {
  return computed(() => {
    const amt = amount();
    const op = untracked(() => operator());
    return `${op}:${amt}`;
  });
}
