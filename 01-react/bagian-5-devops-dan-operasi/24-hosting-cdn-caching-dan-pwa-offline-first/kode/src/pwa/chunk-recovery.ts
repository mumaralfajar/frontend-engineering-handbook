// File: src/pwa/chunk-recovery.ts
const CHUNK_RELOAD_KEY = 'antrerapi:chunk-reload-attempted';

export function isChunkLoadFailure(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : '';

  return (
    /ChunkLoadError/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  );
}

export function attemptChunkErrorRecovery(params: {
  error: unknown;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  reload: () => void;
}): 'reloaded' | 'already-attempted' | 'ignored' {
  if (!isChunkLoadFailure(params.error)) {
    return 'ignored';
  }

  if (params.storage.getItem(CHUNK_RELOAD_KEY) === '1') {
    return 'already-attempted';
  }

  params.storage.setItem(CHUNK_RELOAD_KEY, '1');
  params.reload();
  return 'reloaded';
}

export function clearChunkRecoveryFlag(storage: Pick<Storage, 'removeItem'>): void {
  storage.removeItem(CHUNK_RELOAD_KEY);
}
