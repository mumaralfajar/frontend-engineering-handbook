// File: test/problem-response.test.ts
import { describe, expect, it } from 'vitest';
import { buildProblemResponse } from '../src/problem-response';

describe('Latihan 2 — RFC 9457 Problem Details', () => {
  it('mengembalikan header application/problem+json dengan field standar', async () => {
    const res = buildProblemResponse(422, 'Stok tidak mencukupi', 'Sisa stok 1 unit.', '/api/v1/checkout');
    expect(res.status).toBe(422);
    expect(res.headers.get('Content-Type')).toBe('application/problem+json');
    const json = (await res.json()) as { type: string; status: number; detail: string };
    expect(json.type).toBe('https://nusamarket.test/problems/http-422');
    expect(json.detail).toContain('Sisa stok 1');
  });
});
