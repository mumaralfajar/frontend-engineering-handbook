// File: test/multi-zones-strangler.test.tsx
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ZoneLink } from '../src/components/zone-link';
import {
  buildMultiZoneRewrites,
  classifyZoneNavigation,
  resolveStranglerTarget,
} from '../src/lib/multi-zones';

afterEach(() => cleanup());

describe('Modul 21 Next.js — Multi-Zones & Strangler Fig', () => {
  it('membangun rewrites Multi-Zones termasuk assetPrefix static zone sekunder', () => {
    const rules = buildMultiZoneRewrites(
      'https://editorial.nusamarket.test',
      'https://checkout.nusamarket.test',
    );
    expect(rules.some((r) => r.source === '/editorial/:path*')).toBe(true);
    expect(rules.some((r) => r.source === '/editorial-static/:path*')).toBe(true);
  });

  it('membedakan soft-link intra-zone dan hard-anchor lintas-zone di ZoneLink', () => {
    expect(classifyZoneNavigation('/', '/products')).toBe('soft-link');
    expect(classifyZoneNavigation('/', '/editorial/kopi')).toBe('hard-anchor');

    render(
      <>
        <ZoneLink currentPath="/" href="/products">
          Produk
        </ZoneLink>
        <ZoneLink currentPath="/" href="/editorial/kopi">
          Editorial
        </ZoneLink>
      </>,
    );

    expect(screen.getByRole('link', { name: 'Produk' }).getAttribute('data-nav-mode')).toBe('soft-link');
    expect(screen.getByRole('link', { name: 'Editorial' }).getAttribute('data-nav-mode')).toBe('hard-anchor');
  });

  it('mengarahkan rute Strangler Fig dan mendukung rollback instan', () => {
    expect(resolveStranglerTarget('/products/kopi', ['/products'])).toBe('app-router');
    expect(resolveStranglerTarget('/legacy-promo', ['/products'])).toBe('legacy-spa');
  });
});
