// File: next.config.ts
import type { NextConfig } from 'next';
import { buildMultiZoneRewrites } from './src/lib/multi-zones';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Pada zone sekunder (editorial), atur assetPrefix: '/editorial-static'.
  async rewrites() {
    return buildMultiZoneRewrites(
      'https://editorial.nusamarket.test',
      'https://checkout.nusamarket.test',
    );
  },
};

export default nextConfig;
