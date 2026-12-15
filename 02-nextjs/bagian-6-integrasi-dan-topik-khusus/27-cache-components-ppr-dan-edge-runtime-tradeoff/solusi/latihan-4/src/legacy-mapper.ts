// File: src/legacy-mapper.ts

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
