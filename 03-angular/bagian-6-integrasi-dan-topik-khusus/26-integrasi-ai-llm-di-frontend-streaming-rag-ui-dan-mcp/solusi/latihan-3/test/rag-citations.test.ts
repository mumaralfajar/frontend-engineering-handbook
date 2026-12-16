// File: test/rag-citations.test.ts
import { describe, expect, it } from 'vitest';
import { validateRagCitations } from '../src/rag-citations';

describe('M26 Latihan 3 · Validasi Sitasi RAG', () => {
  it('menerima sitasi valid dan menolak skor di luar 0..1 atau docId kosong', () => {
    expect(
      validateRagCitations([{ docId: 'SOP-01', title: 'KYC Cabang', score: 0.91 }])
    ).toBe(true);
    expect(
      validateRagCitations([{ docId: '', title: 'KYC Cabang', score: 0.91 }])
    ).toBe(false);
    expect(
      validateRagCitations([{ docId: 'SOP-01', title: 'KYC', score: 1.5 }])
    ).toBe(false);
  });
});
