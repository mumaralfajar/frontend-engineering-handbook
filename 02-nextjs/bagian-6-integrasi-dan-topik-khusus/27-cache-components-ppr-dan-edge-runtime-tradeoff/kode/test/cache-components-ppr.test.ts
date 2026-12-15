// File: test/cache-components-ppr.test.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  chooseNextRuntime,
  classifyPprSlot,
  mapLegacySegmentConfig,
} from '../src/lib/runtime-selector';
import { getCachedCatalogHighlights } from '../src/server/catalog-cache';

describe('Modul 27 — Cache Components, PPR & Edge vs Node Runtime', () => {
  it('memilih Node.js runtime untuk TCP DB pool dan Edge untuk gateway stateless', () => {
    expect(
      chooseNextRuntime({
        needsTcpDatabasePool: true,
        needsNodeFsOrCrypto: false,
        statelessGatewayOnly: false,
      })
    ).toBe('nodejs');

    expect(
      chooseNextRuntime({
        needsTcpDatabasePool: false,
        needsNodeFsOrCrypto: false,
        statelessGatewayOnly: true,
      })
    ).toBe('edge');
  });

  it('mengklasifikasikan slot PPR dan memetakan segment config lama', () => {
    expect(classifyPprSlot(false, true)).toBe('static-shell');
    expect(classifyPprSlot(true, false)).toBe('dynamic-suspense');
    expect(mapLegacySegmentConfig({ revalidate: 60 })).toContain('"use cache"');
  });

  it('memuat katalog ter-cache dan memastikan next.config.ts mengaktifkan cacheComponents', async () => {
    const items = await getCachedCatalogHighlights();
    expect(items).toHaveLength(2);

    const cfg = fs.readFileSync(
      path.resolve(__dirname, '../next.config.ts'),
      'utf8'
    );
    expect(cfg).toContain('cacheComponents: true');
  });
});
