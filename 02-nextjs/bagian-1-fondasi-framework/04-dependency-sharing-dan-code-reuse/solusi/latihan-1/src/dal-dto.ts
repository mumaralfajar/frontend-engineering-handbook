// File: src/dal-dto.ts
export interface InternalVendorRow {
  readonly id: string;
  readonly title: string;
  readonly priceIdr: number;
  readonly supplierCostIdr: number;
}

export function toPublicProductDto(row: InternalVendorRow) {
  return {
    id: row.id,
    title: row.title,
    priceIdr: row.priceIdr,
  };
}
