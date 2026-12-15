// File: src/lib/security-policy.ts
export type NusaRole = 'GUEST' | 'CUSTOMER' | 'EDITOR' | 'MERCHANT_ADMIN';

export interface ActorContext {
  readonly userId: string;
  readonly role: NusaRole;
}

export interface OrderRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly customerEmail: string;
  readonly customerNik: string;
  readonly totalIdr: number;
}

export function buildCspHeader(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function isAllowedOrigin(
  request: Request,
  allowedHosts: readonly string[],
): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    return allowedHosts.includes(parsed.host);
  } catch {
    return false;
  }
}

export function canAccessOrder(actor: ActorContext, order: OrderRecord): boolean {
  if (actor.role === 'MERCHANT_ADMIN') return true;
  if (actor.role === 'CUSTOMER') return actor.userId === order.ownerId;
  return false;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function maskNik(nik: string): string {
  if (nik.length < 4) return '****';
  return `${'*'.repeat(nik.length - 4)}${nik.slice(-4)}`;
}
