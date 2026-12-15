// File: test/tailwind-source.test.ts
import { describe, expect, it } from 'vitest';
import { buildTailwindSourceDirectives } from '../src/tailwind-source';

describe('Latihan 3 — Tailwind v4 Monorepo @source', () => {
  it('menghasilkan direktif @source untuk paket UI', () => {
    expect(buildTailwindSourceDirectives(['../../packages/ui/src'])).toBe(
      '@source "../../packages/ui/src";',
    );
  });
});
