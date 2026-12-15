// File: src/domain/ci-gates.ts
export interface AssetSizeEntry {
  file: string;
  gzipBytes: number;
}

export interface BudgetEvaluation {
  passed: boolean;
  maxGzipBytes: number;
  oversizedAssets: readonly AssetSizeEntry[];
}

export function evaluateBundleBudget(
  assets: readonly AssetSizeEntry[],
  maxGzipBytes = 95 * 1024,
): BudgetEvaluation {
  const oversizedAssets = assets.filter((asset) => asset.gzipBytes > maxGzipBytes);
  return {
    passed: oversizedAssets.length === 0,
    maxGzipBytes,
    oversizedAssets,
  };
}

export function buildPlaywrightStorageState({
  origin,
  tenantSlug,
  role,
}: {
  origin: string;
  tenantSlug: string;
  role: 'OWNER' | 'ADMIN' | 'STAFF';
}) {
  const parsedOrigin = new URL(origin);
  return {
    cookies: [
      {
        name: 'antrerapi_bff_session',
        value: 'e2e-session-placeholder',
        domain: parsedOrigin.hostname,
        path: '/',
        httpOnly: true,
        secure: parsedOrigin.protocol === 'https:',
        sameSite: 'Lax' as const,
      },
    ],
    origins: [
      {
        origin: parsedOrigin.origin,
        localStorage: [
          {
            name: 'antrerapi-e2e-prefs',
            value: JSON.stringify({ tenantSlug, role }),
          },
        ],
      },
    ],
  };
}

export interface AxeViolationSummary {
  id: string;
  impact?: 'minor' | 'moderate' | 'serious' | 'critical' | null;
}

export function evaluateA11yGate(violations: readonly AxeViolationSummary[]): {
  passed: boolean;
  blockingIds: readonly string[];
} {
  const blockingIds = violations
    .filter((v) => v.impact === 'critical' || v.impact === 'serious' || !v.impact)
    .map((v) => v.id);
  return {
    passed: blockingIds.length === 0,
    blockingIds,
  };
}
