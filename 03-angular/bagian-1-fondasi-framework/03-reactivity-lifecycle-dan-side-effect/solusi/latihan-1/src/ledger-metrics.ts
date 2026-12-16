// File: src/ledger-metrics.ts
import { computed, signal } from '@angular/core';

export function createLedgerMetrics(initialAmounts: number[]) {
  const amounts = signal(initialAmounts);
  const count = computed(() => amounts().length);
  const totalIdr = computed(() => amounts().reduce((a, b) => a + b, 0));
  return { amounts, count, totalIdr };
}
