// File: src/installment.ts
export interface InstallmentPlan {
  readonly principalIdr: number;
  readonly months: number;
  readonly scheduleIdr: readonly number[];
  readonly totalPaidIdr: number;
}

export function buildInstallmentPlan(principalIdr: number, months: number): InstallmentPlan {
  if (!Number.isInteger(principalIdr) || principalIdr <= 0) {
    throw new RangeError('Pokok pinjaman wajib bilangan bulat Rupiah > 0.');
  }
  if (!Number.isInteger(months) || months < 1 || months > 36) {
    throw new RangeError('Tenor wajib bilangan bulat 1..36 bulan.');
  }

  const base = Math.floor(principalIdr / months);
  const remainder = principalIdr % months;
  const scheduleIdr = Array.from({ length: months }, (_, idx) =>
    idx === months - 1 ? base + remainder : base,
  );

  return {
    principalIdr,
    months,
    scheduleIdr,
    totalPaidIdr: scheduleIdr.reduce((acc, v) => acc + v, 0),
  };
}
