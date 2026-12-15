// File: src/chunk-guard.ts
export function recoverChunkLoadOnce(params: {
  errorMessage: string;
  hasReloaded: () => boolean;
  markReloaded: () => void;
  reloadPage: () => void;
}): boolean {
  const isChunkErr =
    /ChunkLoadError/i.test(params.errorMessage) ||
    /Failed to fetch dynamically imported module/i.test(params.errorMessage);

  if (!isChunkErr || params.hasReloaded()) {
    return false;
  }

  params.markReloaded();
  params.reloadPage();
  return true;
}
