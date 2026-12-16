// File: src/app/core/strangler-router.service.ts
import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class StranglerRouterService {
  private readonly migratedPrefixes = ['/cif', '/mutations'] as const;
  private readonly canaryBranches = new Set(['JKT-01', 'BDG-03']);

  resolveRuntimeTarget(
    routePath: string,
    branchCode: string
  ): 'ANGULAR_22' | 'LEGACY_HOST' {
    const isRouteReady = this.migratedPrefixes.some((p) =>
      routePath.startsWith(p)
    );
    if (isRouteReady && this.canaryBranches.has(branchCode)) {
      return 'ANGULAR_22';
    }
    return 'LEGACY_HOST';
  }
}
