// File: src/lib/runtime-selector.ts

export interface RuntimeRequirements {
  needsTcpDatabasePool: boolean;
  needsNodeFsOrCrypto: boolean;
  statelessGatewayOnly: boolean;
}

export function chooseNextRuntime(req: RuntimeRequirements): 'nodejs' | 'edge' {
  if (req.needsTcpDatabasePool || req.needsNodeFsOrCrypto) {
    return 'nodejs';
  }
  return req.statelessGatewayOnly ? 'edge' : 'nodejs';
}

export function classifyPprSlot(
  usesDynamicRequestApi: boolean,
  usesUseCache: boolean
): 'static-shell' | 'dynamic-suspense' {
  if (usesDynamicRequestApi && !usesUseCache) {
    return 'dynamic-suspense';
  }
  return 'static-shell';
}

export function mapLegacySegmentConfig(legacy: {
  dynamic?: 'force-dynamic' | 'force-static';
  revalidate?: number | false;
}): string {
  if (legacy.dynamic === 'force-dynamic' || legacy.revalidate === 0) {
    return 'Hapus dynamic/revalidate=0; bungkus akses dinamis di <Suspense>.';
  }
  if (typeof legacy.revalidate === 'number' && legacy.revalidate > 0) {
    return 'Ganti dengan direktif "use cache" + cacheLife() di komponen atau fungsi.';
  }
  return 'Pertahankan di static shell default Cache Components.';
}
