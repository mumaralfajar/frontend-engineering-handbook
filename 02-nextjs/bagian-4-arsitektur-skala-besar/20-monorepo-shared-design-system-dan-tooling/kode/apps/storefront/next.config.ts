// File: apps/storefront/next.config.ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@nusamarket/contracts', '@nusamarket/ui'],
};

export default nextConfig;
