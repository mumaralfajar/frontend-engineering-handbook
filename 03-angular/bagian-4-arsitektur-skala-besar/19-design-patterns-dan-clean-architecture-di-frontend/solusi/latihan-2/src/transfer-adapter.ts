// File: src/transfer-adapter.ts
export interface RawCoreTxDto {
  readonly ref_no: string;
  readonly amount_idr: number;
  readonly owner_nik: string;
}

export interface DomainTx {
  readonly reference: string;
  readonly amountIdr: number;
  readonly maskedNik: string;
}

export function adaptCoreTransferResponse(dto: RawCoreTxDto): DomainTx {
  if (!Number.isInteger(dto.amount_idr)) {
    throw new Error('BR-02: Nominal wajib integer Rupiah.');
  }
  const d = dto.owner_nik.replace(/\D/g, '');
  return {
    reference: dto.ref_no,
    amountIdr: dto.amount_idr,
    maskedNik: `${d.slice(0, 4)}${'*'.repeat(Math.max(0, d.length - 8))}${d.slice(-4)}`,
  };
}
