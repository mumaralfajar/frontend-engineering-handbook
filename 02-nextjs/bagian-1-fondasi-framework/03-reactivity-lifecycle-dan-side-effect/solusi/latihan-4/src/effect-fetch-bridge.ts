// File: src/effect-fetch-bridge.ts
export async function loadInitialCatalogServerFirst<T>(
  serverLoader: () => Promise<T>,
): Promise<T> {
  return serverLoader();
}
