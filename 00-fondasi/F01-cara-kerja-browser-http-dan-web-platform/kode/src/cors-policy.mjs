// File: src/cors-policy.mjs

/**
 * Mengevaluasi header CORS ketat berbasis allow-list.
 * Sesuai Fetch Standard, wildcard '*' ditolak keras jika allowCredentials bernilai true.
 */
export function evaluateCors({
  origin,
  allowList,
  allowCredentials = false,
}) {
  if (allowCredentials && allowList.includes('*')) {
    throw new Error(
      'Konfigurasi CORS tidak valid: Access-Control-Allow-Origin "*" tidak boleh digabung dengan credentials: true.',
    );
  }

  const baseHeaders = {
    Vary: 'Origin',
  };

  if (!origin) {
    return { allowed: true, headers: baseHeaders };
  }

  if (allowList.includes('*') && !allowCredentials) {
    return {
      allowed: true,
      headers: {
        ...baseHeaders,
        'Access-Control-Allow-Origin': '*',
      },
    };
  }

  if (!allowList.includes(origin)) {
    return { allowed: false, headers: baseHeaders };
  }

  const headers = {
    ...baseHeaders,
    'Access-Control-Allow-Origin': origin,
  };

  if (allowCredentials) {
    headers['Access-Control-Allow-Credentials'] = 'true';
  }

  return { allowed: true, headers };
}

/**
 * Menyusun header respons untuk request OPTIONS preflight.
 */
export function buildPreflightHeaders({
  origin,
  allowList,
  allowCredentials = false,
  allowedMethods = ['GET', 'POST', 'OPTIONS'],
  allowedHeaders = ['Content-Type', 'If-None-Match', 'X-Idempotency-Key'],
  maxAgeSeconds = 600,
}) {
  const evaluation = evaluateCors({ origin, allowList, allowCredentials });
  if (!evaluation.allowed) {
    return evaluation;
  }

  return {
    allowed: true,
    headers: {
      ...evaluation.headers,
      'Access-Control-Allow-Methods': allowedMethods.join(', '),
      'Access-Control-Allow-Headers': allowedHeaders.join(', '),
      'Access-Control-Max-Age': String(maxAgeSeconds),
    },
  };
}
