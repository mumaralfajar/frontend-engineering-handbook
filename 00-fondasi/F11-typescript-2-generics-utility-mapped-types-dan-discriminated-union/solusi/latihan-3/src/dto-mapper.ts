// File: src/dto-mapper.ts
export interface ProductEntity {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly priceIdr: number;
  readonly stock: number;
  readonly internalCostIdr: number;
}

export type PublicProductCard = Pick<ProductEntity, 'id' | 'sku' | 'name' | 'priceIdr'>;
export type CreateProductDto = Omit<ProductEntity, 'id'>;
export type PatchProductDto = Partial<Omit<ProductEntity, 'id' | 'sku' | 'internalCostIdr'>>;

export async function fetchProductRecord(id: string): Promise<ProductEntity> {
  return {
    id,
    sku: 'KOP-001',
    name: 'Kopi Flores Bajawa',
    priceIdr: 95_000,
    stock: 20,
    internalCostIdr: 55_000,
  };
}

export type FetchedProduct = Awaited<ReturnType<typeof fetchProductRecord>>;

export function toPublicProductCard(entity: Readonly<FetchedProduct>): PublicProductCard {
  return {
    id: entity.id,
    sku: entity.sku,
    name: entity.name,
    priceIdr: entity.priceIdr,
  };
}

export function mergeProductPatch(
  entity: Readonly<ProductEntity>,
  patch: Readonly<PatchProductDto>,
): ProductEntity {
  if (
    patch.priceIdr !== undefined &&
    (!Number.isInteger(patch.priceIdr) || patch.priceIdr < 0)
  ) {
    throw new RangeError('priceIdr wajib bilangan bulat >= 0.');
  }
  if (patch.stock !== undefined && (!Number.isInteger(patch.stock) || patch.stock < 0)) {
    throw new RangeError('stock wajib bilangan bulat >= 0.');
  }
  return {
    ...entity,
    ...patch,
  };
}
