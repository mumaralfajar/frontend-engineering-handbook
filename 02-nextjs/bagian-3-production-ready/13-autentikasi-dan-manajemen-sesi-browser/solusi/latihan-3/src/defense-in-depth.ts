// File: src/defense-in-depth.ts
export function shouldOptimisticallyRedirect(pathname: string, hasCookie: boolean): boolean {
  return pathname.startsWith('/account') && !hasCookie;
}

export function assertVerifiedRole(verifiedRole: string | null, required: string): void {
  if (verifiedRole !== required) {
    throw new Error('FORBIDDEN');
  }
}
