// File: src/branch-counter.ts
import { computed, signal } from '@angular/core';

export function createBranchCounter(initial = 0) {
  const count = signal(initial);
  const status = computed(() => (count() >= 5 ? 'Padat' : 'Normal'));
  const increment = () => count.update((n) => n + 1);
  return { count, status, increment };
}
