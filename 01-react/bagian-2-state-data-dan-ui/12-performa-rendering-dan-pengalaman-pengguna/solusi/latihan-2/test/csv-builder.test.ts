// File: test/csv-builder.test.ts
import { describe, expect, it } from 'vitest';
import { buildCsv } from '../src/csv-builder.ts';

describe('Latihan 2 · buildCsv', () => {
  it('meng-escape koma/kutip dan me-masking telepon sesuai BR-05', () => {
    const csv = buildCsv([
      {
        id: 'AR-1',
        customerName: 'Ayu, "Melati"',
        phone: '081234568901',
        totalRupiah: 150000,
      },
    ]);
    expect(csv).toContain('"Ayu, ""Melati"""');
    expect(csv).toContain('0812-****-8901');
    expect(csv).toContain('150000');
  });
});
