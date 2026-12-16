// File: src/branch-selector.ts
import { computed, linkedSignal, signal } from '@angular/core';

const MAP = {
  JKT: ['JKT-01', 'JKT-02'],
  BDG: ['BDG-01', 'BDG-02'],
} as const;

export function createBranchAccountSelector() {
  const branch = signal<'JKT' | 'BDG'>('JKT');
  const options = computed(() => MAP[branch()]);
  const selectedAccount = linkedSignal<readonly string[], string>({
    source: options,
    computation: (list) => list[0] ?? '',
  });
  return { branch, selectedAccount };
}
