// File: src/customer-acl.ts
export interface RawCoreCustomerDto {
  readonly cif_no: string;
  readonly nik_raw: string;
  readonly balance_idr: number;
}

export interface CleanCustomerDomain {
  readonly cif: string;
  readonly maskedNik: string;
  readonly balanceIdr: number;
}

export function mapCustomerDto(dto: RawCoreCustomerDto): CleanCustomerDomain {
  if (!Number.isInteger(dto.balance_idr) || dto.balance_idr < 0) {
    throw new Error('BR-02: Saldo tidak valid (bukan integer non-negatif).');
  }
  const d = dto.nik_raw.replace(/\D/g, '');
  const maskedNik =
    d.length >= 8 ? `${d.slice(0, 4)}${'*'.repeat(d.length - 8)}${d.slice(-4)}` : '****';
  return {
    cif: dto.cif_no,
    maskedNik,
    balanceIdr: dto.balance_idr,
  };
}
