// File: src/error-redactor.ts
export function redactErrorEvent(event: {
  message: string;
  tenantSlug: string;
  authorizationHeader?: string;
}) {
  const cleanMessage = event.message
    .replace(/\b\d{16}\b/g, '[NIK-DISENSOR]')
    .replace(/\b(?:\+62|0)8\d{7,11}\b/g, '[TELEPON-DISENSOR]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[EMAIL-DISENSOR]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [TOKEN-DISENSOR]');

  return {
    message: cleanMessage,
    tenantSlug: event.tenantSlug,
    ...(event.authorizationHeader ? { authorizationHeader: '[DISENSOR]' } : {}),
  };
}
