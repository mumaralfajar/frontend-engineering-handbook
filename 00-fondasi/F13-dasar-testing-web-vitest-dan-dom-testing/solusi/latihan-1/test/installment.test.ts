// File: test/installment.test.ts
import { describe, expect, it } from 'vitest';
import { buildInstallmentPlan } from '../src/installment.ts';

describe('buildInstallmentPlan', () => {
  it('membagi pokok pinjaman menjadi integer Rupiah dan menempatkan sisa di bulan terakhir', () => {
    const plan = buildInstallmentPlan(1_000_000, 3);
    expect(plan.scheduleIdr).toEqual([333_333, 333_333, 333_334]);
    expect(plan.totalPaidIdr).toBe(1_000_000);
  });

  it('menolak pokok float atau tenor di luar rentang 1..36', () => {
    expect(() => buildInstallmentPlan(100_000.5, 3)).toThrow(RangeError);
    expect(() => buildInstallmentPlan(100_000, 0)).toThrow(RangeError);
  });
});
