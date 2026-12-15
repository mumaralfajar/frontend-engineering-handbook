// File: test/url-filter.test.ts
import { expect, test } from 'vitest';
import { buildFilterQuery, parseFilterParams } from '../src/url-filter.ts';

test('parseFilterParams memvalidasi enum status serta page dan buildFilterQuery menghapus nilai default', () => {
  const parsed = parseFilterParams(new URLSearchParams('status=hack&staff=%20Andi%20&page=-5'));
  expect(parsed).toEqual({ status: 'all', staff: 'Andi', page: 1 });

  const valid = parseFilterParams(new URLSearchParams('status=waiting&page=3'));
  expect(valid).toEqual({ status: 'waiting', staff: '', page: 3 });

  expect(buildFilterQuery({ status: 'all', staff: '  ', page: 1 }).toString()).toBe('');
  expect(buildFilterQuery({ status: 'waiting', staff: 'Rina', page: 2 }).toString()).toBe(
    'status=waiting&staff=Rina&page=2',
  );
});
