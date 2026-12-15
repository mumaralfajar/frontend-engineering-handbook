// File: test/docker-audit.test.ts
import { describe, expect, it } from 'vitest';
import { auditContainerSetup } from '../src/docker-audit';

describe('Latihan 1 — Audit Dockerfile & .dockerignore', () => {
  it('meloloskan konfigurasi multi-stage non-root yang lengkap', () => {
    const result = auditContainerSetup({
      nextConfig: "export default { output: 'standalone' };",
      dockerignore: 'node_modules\n.next\n.env\n',
      dockerfile:
        'FROM node:26-alpine AS builder\nFROM node:26-alpine AS runner\nCOPY --from=builder /app/.next/standalone ./\nUSER nextjs\n',
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('menolak konfigurasi tanpa standalone atau berjalan sebagai root', () => {
    const result = auditContainerSetup({
      nextConfig: 'export default {};',
      dockerignore: 'dist\n',
      dockerfile: 'FROM node:26-alpine\nUSER root\n',
    });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThanOrEqual(4);
  });
});
