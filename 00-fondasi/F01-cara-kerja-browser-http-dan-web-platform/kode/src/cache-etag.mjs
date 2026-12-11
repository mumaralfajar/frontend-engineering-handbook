// File: src/cache-etag.mjs
import { createHash } from 'node:crypto';

export const CACHE_PRESETS = Object.freeze({
  revalidateHtml: 'no-cache, must-revalidate',
  immutableAsset: 'public, max-age=31536000, immutable',
  noStorePrivate: 'private, no-store',
});

/**
 * Menghasilkan strong ETag deterministik berbasis SHA-256 isi payload.
 */
export function computeStrongEtag(payload) {
  const hash = createHash('sha256').update(payload).digest('hex').slice(0, 16);
  return `"${hash}"`;
}

/**
 * Memeriksa apakah header If-None-Match dari client cocok dengan ETag server saat ini.
 */
export function isIfNoneMatchFresh(requestHeaders, currentEtag) {
  const raw = requestHeaders['if-none-match'];
  if (!raw || typeof raw !== 'string') {
    return false;
  }

  const trimmed = raw.trim();
  if (trimmed === '*') {
    return true;
  }

  const candidates = trimmed.split(',').map((item) => item.trim());
  return candidates.includes(currentEtag);
}
