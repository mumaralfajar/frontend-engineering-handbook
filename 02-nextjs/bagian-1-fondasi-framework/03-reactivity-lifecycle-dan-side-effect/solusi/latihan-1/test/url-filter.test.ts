// File: test/url-filter.test.ts
import { describe, expect, it } from 'vitest';
import { buildCategoryQuery } from '../src/url-filter.ts';

describe('Latihan 1 — State Filter UI di URL searchParams', () => {
  it('membangun query string bersih dan menghilangkan kategori default semua', () => {
    expect(buildCategoryQuery('semua')).toBe('');
    expect(buildCategoryQuery('kopi', ' gayo ')).toBe('?category=kopi&q=gayo');
  });
});
