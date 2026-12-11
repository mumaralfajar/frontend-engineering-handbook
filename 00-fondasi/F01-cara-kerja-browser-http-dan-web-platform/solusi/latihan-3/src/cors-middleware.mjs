// File: src/cors-middleware.mjs

/**
 * Mengevaluasi header CORS + OPTIONS preflight sesuai allow-list ketat.
 */
export function resolveCorsResponse({
  method,
  origin,
  allowList,
  allowCredentials = false,
  allowedMethods = ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders = ['Content-Type', 'Authorization'],
}) {
  if (allowCredentials && allowList.includes('*')) {
    throw new Error('Kombinasi allowList "*" dengan allowCredentials=true melanggar Fetch Standard.');
  }

  const headers = { Vary: 'Origin' };
  const isAllowed = !origin || allowList.includes(origin) || (allowList.includes('*') && !allowCredentials);

  if (!isAllowed) {
    return { status: 403, allowed: false, headers };
  }

  if (origin) {
    headers['Access-Control-Allow-Origin'] = allowList.includes('*') && !allowCredentials ? '*' : origin;
    if (allowCredentials) {
      headers['Access-Control-Allow-Credentials'] = 'true';
    }
  }

  if (method === 'OPTIONS') {
    headers['Access-Control-Allow-Methods'] = allowedMethods.join(', ');
    headers['Access-Control-Allow-Headers'] = allowedHeaders.join(', ');
    headers['Access-Control-Max-Age'] = '600';
    return { status: 204, allowed: true, headers };
  }

  return { status: 200, allowed: true, headers };
}
