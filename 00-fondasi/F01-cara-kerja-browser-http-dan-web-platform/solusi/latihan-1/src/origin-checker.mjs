// File: src/origin-checker.mjs

function effectivePort(urlObj) {
  if (urlObj.port) {
    return urlObj.port;
  }
  if (urlObj.protocol === 'http:') return '80';
  if (urlObj.protocol === 'https:') return '443';
  return '';
}

/**
 * Memeriksa apakah dua URL memiliki origin yang sama (scheme + host + port efektif).
 * Sesuai Same-Origin Policy (RFC 6454), URL non-HTTP/HTTPS atau opaque origin dianggap berbeda.
 */
export function isSameOrigin(rawA, rawB) {
  let urlA;
  let urlB;
  try {
    urlA = new URL(rawA);
    urlB = new URL(rawB);
  } catch {
    return false;
  }

  if (!['http:', 'https:'].includes(urlA.protocol) || !['http:', 'https:'].includes(urlB.protocol)) {
    return false;
  }

  return (
    urlA.protocol === urlB.protocol &&
    urlA.hostname.toLowerCase() === urlB.hostname.toLowerCase() &&
    effectivePort(urlA) === effectivePort(urlB)
  );
}
