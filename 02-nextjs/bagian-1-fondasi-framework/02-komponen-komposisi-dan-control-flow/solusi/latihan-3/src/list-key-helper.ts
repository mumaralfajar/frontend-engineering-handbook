// File: src/list-key-helper.ts
export function getStableCatalogKeys(items: readonly { readonly sku: string }[]): readonly string[] {
  const seen = new Set<string>();
  return items.map((item) => {
    if (seen.has(item.sku)) {
      throw new Error(`SKU duplikat tidak boleh dipakai sebagai key: ${item.sku}`);
    }
    seen.add(item.sku);
    return item.sku;
  });
}
