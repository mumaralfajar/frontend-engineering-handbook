// File: src/http-cache-handler.mjs
import { createHash } from 'node:crypto';

function makeEtag(body) {
  return `"${createHash('sha256').update(body).digest('hex').slice(0, 16)}"`;
}

/**
 * Menentukan header Cache-Control dan status 304 vs 200 sesuai kategori resource.
 */
export function buildCachedResponse({ kind, body, requestHeaders = {} }) {
  if (kind === 'private') {
    return {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie, Authorization',
      },
      body,
    };
  }

  const etag = makeEtag(body);
  const cacheControl =
    kind === 'asset'
      ? 'public, max-age=31536000, immutable'
      : 'no-cache, must-revalidate';

  const ifNoneMatch = requestHeaders['if-none-match'] ?? requestHeaders['If-None-Match'];
  if (typeof ifNoneMatch === 'string' && ifNoneMatch.split(',').map((s) => s.trim()).includes(etag)) {
    return {
      status: 304,
      headers: {
        'Cache-Control': cacheControl,
        ETag: etag,
      },
      body: '',
    };
  }

  return {
    status: 200,
    headers: {
      'Cache-Control': cacheControl,
      ETag: etag,
    },
    body,
  };
}
