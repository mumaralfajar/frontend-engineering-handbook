// File: vitest.config.ts
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      'next/cache': path.resolve(import.meta.dirname, 'test/next-cache-mock.ts'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
