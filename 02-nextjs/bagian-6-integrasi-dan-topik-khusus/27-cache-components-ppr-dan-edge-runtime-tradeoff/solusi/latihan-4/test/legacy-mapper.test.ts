// File: test/legacy-mapper.test.ts
import { describe, expect, it } from 'vitest';
import { mapLegacySegmentConfig } from '../src/legacy-mapper';

describe('Latihan 4 — Migrasi Segment Config Lama', () => {
  it('memetakan force-dynamic dan revalidate ke Cache Components', () => {
    expect(mapLegacySegmentConfig({ dynamic: 'force-dynamic' })).toContain('<Suspense>');
    expect(mapLegacySegmentConfig({ revalidate: 60 })).toContain('"use cache"');
  });
});
